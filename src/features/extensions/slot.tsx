import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Instance } from "@/features/instances/instance";
import { extensionLinks, useExtensions } from "./registry";
import { ExtensionFrame } from "./frame";

export function ExtensionSlot({
    slot,
    instance,
}: {
    slot: "instance.actions" | "instance.overview";
    instance: Instance;
}) {
    const { extensions } = useExtensions();
    if (slot === "instance.actions") {
        return extensionLinks(extensions, slot, instance.id).map(
            ({ href, label }) => (
                <Link
                    key={href}
                    href={href}
                    className="instance-view-link extension-action"
                >
                    {label} <ArrowUpRight size={15} aria-hidden />
                </Link>
            ),
        );
    }

    return extensions.flatMap((extension) =>
        extension.slots.map(
            (item, index) =>
                item.slot === slot && (
                    <section
                        key={extension.id + ":" + index}
                        className="guest-card"
                        aria-label={item.title}
                    >
                        <ExtensionFrame
                            extension={extension}
                            target={{ slot }}
                            entry={item.entry}
                            title={item.title}
                            instance={instance}
                        />
                    </section>
                ),
        ),
    );
}
