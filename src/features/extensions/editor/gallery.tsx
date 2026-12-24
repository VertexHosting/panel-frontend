import { useState, type CSSProperties } from "react";
import { AnimatePresence } from "motion/react";
import {
    ArrowLeft,
    ChevronRight,
    Plus,
    Check,
    ChevronDown,
    Copy,
    TriangleAlert,
} from "lucide-react";
import { Confirm } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { icons, templates, startDesign, sampleInstance } from "./design";
import type { Design } from "./visual";

type Template = (typeof templates)[number];

function Miniature({ template }: { template: Template }) {
    const { icon, accent, pages } = template;
    if (icon === "plus")
        return (
            <div className="xb-art xb-blank" aria-hidden>
                <Plus size={27} />
            </div>
        );
    const Icon = icons[icon];
    const hero = pages[0].blocks[0];
    const request = pages[0].blocks.find((b) => b.type === "request");
    const hasInput = pages[0].blocks.some((b) => b.type === "field");
    const title =
        hero.type === "hero"
            ? hero.title.replace("{{instance.name}}", sampleInstance.name)
            : "";
    return (
        <div
            className="xb-art"
            style={{ "--art": accent } as CSSProperties}
            aria-hidden
        >
            <div className="xb-miniature">
                <div className="xb-mini-banner">
                    <Icon size={17} strokeWidth={2} />
                    <b>{title}</b>
                </div>
                <div className="xb-mini-body">
                    {request ? (
                        <div className="xb-mini-request">
                            {hasInput && <i />}
                            <span>{request.label}</span>
                        </div>
                    ) : icon === "clock" ? (
                        <div className="xb-mini-alert">
                            <TriangleAlert size={13} />
                            <i />
                        </div>
                    ) : icon === "server" ? (
                        <div className="xb-mini-facts">
                            <span />
                            <span />
                        </div>
                    ) : (
                        [0, 1].map((n) => (
                            <div className="xb-mini-line" key={n}>
                                {icon === "book" && (
                                    <span>{!n && <Check size={9} />}</span>
                                )}
                                <i />
                                {icon === "life" && <ChevronDown size={10} />}
                                {icon === "terminal" && <Copy size={10} />}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

export function TemplateGallery({
    onChoose,
    back,
}: {
    onChoose: (design: Design) => void;
    back?: () => void;
}) {
    const [pending, setPending] = useState<Template>();
    return (
        <section className="xb-gallery">
            <div className="xb-row">
                <div>
                    <h2>Choose a starting point</h2>
                    <p>
                        Pick a template and make it your own, or start with a
                        blank page.
                    </p>
                </div>
                {back && (
                    <Button className="secondary" onClick={back}>
                        <ArrowLeft /> Back to design
                    </Button>
                )}
            </div>
            <div className="xb-templates">
                {templates.map((template) => (
                    <button
                        type="button"
                        className="xb-template"
                        key={template.name}
                        onClick={() =>
                            back
                                ? setPending(template)
                                : onChoose(startDesign(template))
                        }
                    >
                        <Miniature template={template} />
                        <div>
                            <strong>
                                {template.name} <ChevronRight size={16} />
                            </strong>
                            <span>{template.description}</span>
                        </div>
                    </button>
                ))}
            </div>
            <AnimatePresence>
                {pending && (
                    <Confirm
                        title="Start a new design?"
                        description="This replaces your current draft, including any custom files. Installed extensions stay unchanged."
                        action="Start new design"
                        onClose={() => setPending(undefined)}
                        onConfirm={() => onChoose(startDesign(pending))}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
