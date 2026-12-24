import {
    ArrowDown,
    ArrowUp,
    Cpu,
    HardDrive,
    MemoryStick,
    type LucideIcon,
} from "lucide-react";
import { bytes } from "@/lib/sizes";
import {
    percent,
    type Guests,
    type Traffic,
} from "@/features/vnodes/telemetry";

type Reading = Guests["instances"][string];

export function ResourceUsage({ reading }: { reading?: Reading }) {
    const cores = reading?.cpu_limit_cores;
    const capacity = cores ? cores * 100 : null;
    const cpu = reading?.cpu_percent;
    const interfaces = Object.entries(reading?.network ?? {})
        .filter(([name]) => name !== "lo")
        .map(([, traffic]) => traffic);

    return (
        <section className="guest-stack overview-resources">
            <h2>Resources</h2>
            <Metric
                icon={Cpu}
                title="CPU"
                value={cpu}
                limit={capacity}
                format={percent}
                note={
                    cores
                        ? cores + (cores === 1 ? " core" : " cores")
                        : undefined
                }
            />
            <Metric
                icon={MemoryStick}
                title="Memory"
                value={reading?.memory_used_bytes}
                limit={reading?.memory_limit_bytes}
            />
            <Metric
                icon={HardDrive}
                title="Disk"
                value={reading?.disk_used_bytes}
                limit={reading?.disk_limit_bytes}
            />
            {interfaces.length > 0 && (
                <div className="overview-traffic">
                    <Transfer
                        label="Download"
                        icon={ArrowDown}
                        interfaces={interfaces}
                        direction="received"
                    />
                    <Transfer
                        label="Upload"
                        icon={ArrowUp}
                        interfaces={interfaces}
                        direction="transmitted"
                    />
                </div>
            )}
        </section>
    );
}

function Metric({
    icon: Icon,
    title,
    value,
    limit,
    format = bytes,
    note,
}: {
    icon: LucideIcon;
    title: string;
    value?: number | null;
    limit?: number | null;
    format?: typeof bytes;
    note?: string;
}) {
    return (
        <div className="overview-metric">
            <div className="guest-bar">
                <span>
                    <Icon size={15} />
                    {title}
                </span>
                <span title={note}>
                    {value == null ? (
                        <small>
                            Usage unavailable
                            {limit != null &&
                                limit > 0 &&
                                " · " + format(limit) + " limit"}
                        </small>
                    ) : (
                        <>
                            <strong>{format(value)}</strong>
                            {limit != null && limit > 0 && (
                                <small> / {format(limit)}</small>
                            )}
                        </>
                    )}
                </span>
            </div>
            {value != null && limit != null && limit > 0 && (
                <progress
                    value={Math.min(value, limit)}
                    max={limit}
                    aria-label={title}
                />
            )}
        </div>
    );
}

function Transfer({
    icon: Icon,
    label,
    direction,
    interfaces,
}: {
    icon: LucideIcon;
    label: string;
    direction: "received" | "transmitted";
    interfaces: Traffic[];
}) {
    const total = interfaces.reduce(
        (sum, item) => sum + item[`${direction}_bytes_total`],
        0,
    );
    const rate = interfaces.reduce<number | null>((sum, item) => {
        const speed = item[`${direction}_bytes_per_second`];
        return sum == null || speed == null ? null : sum + speed;
    }, 0);

    return (
        <div>
            <small>
                <Icon size={14} />
                {label}
            </small>
            <strong>{rate == null ? "—" : bytes(rate) + "/s"}</strong>
            <small>{bytes(total)} total</small>
        </div>
    );
}
