"use client";

import { Info } from "lucide-react";
import { Popover } from "radix-ui";
import { useId } from "react";
import { signedOffset, type Report } from "@/lib/node-telemetry";

export function NodeLoadInfo({ report }: { report?: Report }) {
    const title = useId();
    const load = report?.sample?.host.load;
    return (
        <Popover.Root>
            <Popover.Trigger
                type="button"
                aria-label="How vNode load works"
                className="inline-flex size-[26px] shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent"
            >
                <Info size={15} aria-hidden />
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    aria-labelledby={title}
                    sideOffset={6}
                    collisionPadding={16}
                    hideWhenDetached
                    className="z-[160] grid max-h-[var(--radix-popover-content-available-height)] w-[min(350px,calc(100vw-32px))] gap-3 overflow-y-auto rounded-2xl border border-border bg-popover p-5 text-[13px] text-muted-foreground shadow-2xl"
                >
                    <strong id={title} className="text-[15px] text-foreground">
                        How vNode load works
                    </strong>
                    <p>
                        Lower scores favor a node for new instances. CPU starts
                        with smoothed usage. If allocations are higher, vNode
                        adds 25% of the difference. Memory and disk each use the
                        higher of usage and allocations. Stopped instances still
                        count.
                    </p>
                    {load && (
                        <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-accent px-3 py-2 text-foreground tabular-nums">
                            <span>CPU {load.cpu}%</span>
                            <span>Memory {load.memory}%</span>
                            <span>Disk {load.disk}%</span>
                        </div>
                    )}
                    <p>
                        The highest percentage counts for 70% of the raw score.
                        The average of all three counts for 30%.
                    </p>
                    <p>
                        vPanel adds the offset to the raw score and keeps the
                        result between 0 and 100.{" "}
                        {report && load && report.placement_score == null
                            ? "Placement is paused, so you see the raw score."
                            : report && load
                              ? "The graph uses the current offset. Check history shows raw readings."
                              : "For example, a raw score of 40 with a −15 offset shows as 25."}
                    </p>
                    {report && load && report.placement_score != null && (
                        <strong className="text-foreground tabular-nums">
                            Raw {load.score} · Offset{" "}
                            {signedOffset(report.load_offset)} · Load{" "}
                            {report.placement_score}/100
                        </strong>
                    )}
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
