import { Plus } from "lucide-react";
import { SizeField } from "@/components/forms/size-field";
import { Button } from "@/components/ui/button";
import {
    Choices,
    Integer,
    Text,
    Toggle,
    Remove,
} from "@/components/package-editor/fields";
import type { Entry } from "@/components/package-editor/entry";
import type { FormProps } from "./environment";
import type { Manifest } from "./package";

export function General({
    model,
    change,
    disabledSections,
    files,
    filename,
    setFilename,
}: FormProps & {
    files: Entry[];
    filename: string;
    setFilename: (name: string) => void;
}) {
    const info = model.blueprint;
    const resources = files
        .map((file) => file.path)
        .filter((path) => path.startsWith("Resources/"));
    const set = (patch: Partial<Manifest["blueprint"]>) =>
        change({ blueprint: { ...info, ...patch } });
    const env = model.environment;
    const requirements = model.requirements;
    return (
        <>
            <div className="pe-section">
                <h2>Package details</h2>
                <div className="pe-grid">
                    <Text
                        label="Name"
                        value={info.name}
                        hint="Example API"
                        set={(name) => set({ name })}
                    />
                    <Text
                        label="Version"
                        value={info.version}
                        hint="1.0.0"
                        set={(version) => set({ version })}
                    />
                    <Text
                        label="Identifier"
                        value={info.identifier}
                        hint="com.example.api"
                        set={(identifier) => set({ identifier })}
                    />
                    <Text
                        label="Filename"
                        value={filename}
                        hint="api.vbp"
                        set={setFilename}
                    />
                </div>
                <Text
                    label="Description"
                    value={info.description}
                    multi
                    hint="What does this package install?"
                    set={(v) => set({ description: v || undefined })}
                />
                <Text
                    label="Author"
                    hint="Name or organization"
                    value={info.author}
                    set={(v) => set({ author: v || undefined })}
                />
                {(resources.length > 0 || info.icon || info.readme) && (
                    <div className="pe-grid">
                        {(["icon", "readme"] as const).map((field) => {
                            const value = info[field];
                            const options = [
                                ["", "None"],
                                ...resources.map((path) => [path, path]),
                            ];
                            if (value && !resources.includes(value))
                                options.push([value, value + " (missing)"]);
                            return (
                                <Choices
                                    key={field}
                                    label={
                                        field === "icon"
                                            ? "Package icon"
                                            : "README"
                                    }
                                    value={value}
                                    options={options}
                                    set={(path) =>
                                        set({ [field]: path || undefined })
                                    }
                                />
                            );
                        })}
                    </div>
                )}
            </div>
            <div className="pe-section">
                <Toggle
                    label="Suggest an instance image"
                    value={!!env}
                    set={(on) =>
                        change({
                            environment: on
                                ? (disabledSections.environment ?? {
                                      image: "debian/13",
                                  })
                                : undefined,
                        })
                    }
                />
                {env && (
                    <>
                        <Text
                            label="Image"
                            hint="debian/13"
                            value={env.image}
                            set={(image) =>
                                change({ environment: { ...env, image } })
                            }
                        />
                        <div className="pe-grid">
                            <Choices
                                label="Instance type"
                                value={env.instance_type}
                                options={[
                                    ["", "Any"],
                                    ["container", "Container"],
                                    ["virtual-machine", "Virtual machine"],
                                ]}
                                set={(v) =>
                                    change({
                                        environment: {
                                            ...env,
                                            instance_type: v || undefined,
                                        },
                                    })
                                }
                            />
                            <Text
                                label="Architecture"
                                value={env.architecture}
                                hint="Host default"
                                set={(v) =>
                                    change({
                                        environment: {
                                            ...env,
                                            architecture: v || undefined,
                                        },
                                    })
                                }
                            />
                        </div>
                    </>
                )}
                <Toggle
                    label="Suggest resource limits"
                    value={!!requirements}
                    set={(on) =>
                        change({
                            requirements: on
                                ? (disabledSections.requirements ?? {
                                      vcpus: 2n,
                                      memory_mib: 2048n,
                                      storage_mib: 10240n,
                                  })
                                : undefined,
                        })
                    }
                />
                {requirements && (
                    <div className="pe-grid">
                        <Integer
                            label="vCPUs"
                            value={requirements.vcpus}
                            hint="2"
                            set={(vcpus) =>
                                change({
                                    requirements: { ...requirements, vcpus },
                                })
                            }
                        />
                        {(["memory_mib", "storage_mib"] as const).map((key) => (
                            <SizeField
                                key={key}
                                label={key === "memory_mib" ? "Memory" : "Disk"}
                                storage="mib"
                                placeholder="Optional"
                                value={
                                    requirements[key] == null
                                        ? undefined
                                        : Number(requirements[key])
                                }
                                onChange={(size) =>
                                    change({
                                        requirements: {
                                            ...requirements,
                                            [key]:
                                                size == null
                                                    ? undefined
                                                    : BigInt(size),
                                        },
                                    })
                                }
                            />
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}

export function Ports({ model, change }: FormProps) {
    const ports = model.network?.ports ?? [];
    const update = (items: typeof ports) =>
        change({
            network: items.length
                ? { ...model.network, ports: items }
                : undefined,
        });
    return (
        <div className="pe-section">
            <div className="pe-bar">
                <h2>Listening ports</h2>
                <Button
                    className="secondary"
                    onClick={() =>
                        update([
                            ...ports,
                            { name: "", port: 8080n, protocol: "tcp" },
                        ])
                    }
                >
                    <Plus />
                    Add port
                </Button>
            </div>
            <p className="muted">
                Use the ports the application listens on inside the instance.
                You choose public allocations during creation.
            </p>
            {ports.map((p, i) => {
                const set = (patch: Partial<typeof p>) =>
                    update(
                        ports.map((item, k) =>
                            k === i ? { ...p, ...patch } : item,
                        ),
                    );
                return (
                    <div className="pe-row pe-port" key={i}>
                        <Text
                            label="Name"
                            value={p.name}
                            hint="http"
                            set={(name) => set({ name })}
                        />
                        <Integer
                            label="Guest port"
                            value={p.port}
                            hint="8080"
                            set={(port) => set({ port })}
                        />
                        <Choices
                            label="Protocol"
                            value={p.protocol}
                            options={[
                                ["tcp", "TCP"],
                                ["udp", "UDP"],
                            ]}
                            set={(protocol) => set({ protocol })}
                        />
                        <Remove
                            label="Remove port"
                            run={() => update(ports.filter((_, k) => k !== i))}
                        />
                    </div>
                );
            })}
        </div>
    );
}
