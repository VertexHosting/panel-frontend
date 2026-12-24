import type { RefObject } from "react";
import Image from "next/image";
import { ArrowUpRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from "@/components/ui/dialog";
import { panelVersion, panelWebsite } from "@/features/config/branding";
import vertexIcon from "@/assets/vertex-icon.png";
import "./about-vpanel.css";

export function AboutVPanel({
    open,
    onOpenChange,
    trigger,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    trigger: RefObject<HTMLButtonElement | null>;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="vertex-dialog about-vpanel"
                showCloseButton={false}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    trigger.current?.focus({ preventScroll: true });
                }}
            >
                <DialogClose asChild>
                    <Button
                        className="icon-button about-close"
                        variant="ghost"
                        size="icon"
                        aria-label="Close"
                    >
                        <X size={18} />
                    </Button>
                </DialogClose>
                <Image
                    className="about-logo"
                    src={vertexIcon}
                    alt=""
                    width={84}
                    height={84}
                    sizes="84px"
                />
                <DialogTitle>
                    <span className="sr-only">About </span>vPanel
                </DialogTitle>
                <DialogDescription>Version {panelVersion}</DialogDescription>
                <div className="about-credit">
                    <span>Made by Vertex</span>
                    <a
                        href={panelWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        vPanel website <ArrowUpRight size={14} aria-hidden />
                    </a>
                </div>
            </DialogContent>
        </Dialog>
    );
}
