"use client";

import Image from "next/image";
import { version } from "../../../package.json";
import vertexIcon from "@/assets/vertex-icon.png";
import { usePanelConfig, type Appearance } from "./panel-config";

export const panelWebsite = "https://vertexapp.net/vpanel/";
export const panelVersion = version;

export function AuthCredit({ preview = false }: { preview?: boolean }) {
    const { showBranding } = usePanelConfig();
    if (!showBranding) return null;
    return (
        <a
            className="auth-credit"
            href={preview ? undefined : panelWebsite}
            target="_blank"
            rel="noopener noreferrer"
        >
            Powered by <strong>vPanel</strong>
        </a>
    );
}

export function SidebarCredit({ preview = false }: { preview?: boolean }) {
    const { showBranding, appearance } = usePanelConfig();
    if (!showBranding || (!preview && appearance !== "desktop")) return null;
    return <VersionLink className="sidebar-credit" preview={preview} />;
}

export function PanelFooter({ previewLayout }: { previewLayout?: Appearance }) {
    const { showBranding, appearance } = usePanelConfig();
    if (!showBranding || (previewLayout ?? appearance) === "desktop")
        return null;
    return (
        <footer className="panel-footer">
            <VersionLink preview={!!previewLayout} />
        </footer>
    );
}

function VersionLink({
    className,
    preview,
}: {
    className?: string;
    preview: boolean;
}) {
    return (
        <a
            className={className}
            href={preview ? undefined : panelWebsite}
            target="_blank"
            rel="noopener noreferrer"
        >
            <Image src={vertexIcon} width={18} height={18} alt="" />
            vPanel {panelVersion}
        </a>
    );
}
