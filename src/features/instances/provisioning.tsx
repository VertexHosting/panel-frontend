import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/forms/form-dialog";
import {
    BlueprintInput,
    useBlueprint,
} from "@/features/instances/creation/blueprint";
import { useMenuImport } from "@/features/instances/menus/import";
import type { InstancePanelProps } from "./instance";

type Installation = {
    menu_import?: "pending" | "applied" | "skipped";
    state: string;
    stage: string;
    output: string;
    message?: string;
    truncated: boolean;
    blueprint: { identifier: string; version: string };
};

export function Provisioning({ base, can, row }: InstancePanelProps) {
    const [open, setOpen] = useState(false);
    const status = usePolledApiData<Installation>(
        can(Permission.InstancesProvisioning) ? base + "/provisioning" : null,
        3500,
        can(Permission.InstancesProvisioning),
    );
    const data = status.data;
    return (
        <section className="guest-card">
            <div className="guest-bar">
                <h2>
                    {data
                        ? data.blueprint.identifier +
                          " · " +
                          data.blueprint.version
                        : "Blueprint"}
                </h2>
                {can(Permission.InstancesReinstall) && (
                    <Button
                        className="secondary"
                        disabled={["queued", "running"].includes(
                            data?.state ?? "",
                        )}
                        onClick={() => setOpen(true)}
                    >
                        Reinstall
                    </Button>
                )}
            </div>
            {status.error && (
                <p className="muted">
                    {status.error.includes("could not find")
                        ? "No blueprint configured"
                        : status.error}
                </p>
            )}
            {data && (
                <>
                    <strong>
                        {data.state} · {data.stage}
                    </strong>
                    {data.message && <p>{data.message}</p>}
                    {data.menu_import && (
                        <p role="status">
                            {data.menu_import === "pending"
                                ? "Waiting for a successful install before updating menus."
                                : data.menu_import === "applied"
                                  ? "Blueprint menus imported."
                                  : "Existing menus were kept. You can import the blueprint from Menus after setup."}
                        </p>
                    )}
                    {data.truncated && <small>Showing recent output</small>}
                    <pre>{data.output}</pre>
                </>
            )}
            <AnimatePresence>
                {open && (
                    <Reinstall
                        can={can}
                        base={base}
                        name={row.name}
                        onClose={() => setOpen(false)}
                        refresh={() => void status.refresh()}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}

function Reinstall({
    can,
    base,
    name,
    onClose,
    refresh,
}: {
    can: InstancePanelProps["can"];
    base: string;
    name: string;
    onClose: () => void;
    refresh: () => void;
}) {
    const blueprint = useBlueprint(
        undefined,
        base.startsWith("/me/") ? base + "/blueprints/inspect" : undefined,
    );
    const menus = useMenuImport(base, can, blueprint.preview);

    async function reinstallInstance(form: FormData) {
        const body = blueprint.payload(form);
        if (body instanceof FormData) menus.attach(body);
        const result = await api<{ menu_import?: string }>(
            base + "/reinstall",
            "POST",
            body,
        );
        if (result?.menu_import === "skipped") {
            toast.warning(
                "Reinstall started, but menus couldn’t be queued. Import them from Menus after setup.",
            );
        } else if (result?.menu_import === "pending") {
            toast.success(
                "Reinstall queued. Menus will update after it succeeds.",
            );
        }
        refresh();
    }

    return (
        <FormDialog
            title="Reinstall in place"
            action="Run installer"
            wide
            disabled={blueprint.blocked || menus.blocked}
            confirmation={name}
            onClose={onClose}
            submit={reinstallInstance}
        >
            <p>
                This starts the guest, stops its managed app and runs the
                installer as root. The installer may change existing files.
            </p>
            <BlueprintInput state={blueprint} reinstall />
            {menus.review()}
        </FormDialog>
    );
}
