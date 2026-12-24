"use client";

import { useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import { api } from "@/lib/api";
import { field } from "@/lib/form-data";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/forms/form-dialog";
import type { Instance } from "@/features/instances/instance";
import { InstanceName } from "./instance-fields";
import "@/features/instances/instances.css";

export function ImportInstance({
    node,
    remote,
}: {
    node: string;
    remote: string;
}) {
    const [open, setOpen] = useState(false);
    const router = useRouter();

    async function importInstance(data: FormData) {
        const instance = await api<Instance>(
            "/vnodes/" + node + "/instances/import",
            "POST",
            {
                remote_id: remote,
                name: field(data, "name"),
            },
        );
        router.push("/admin/instances/" + instance.id);
    }

    return (
        <>
            <Button className="secondary" onClick={() => setOpen(true)}>
                Import into panel
            </Button>
            <AnimatePresence>
                {open && (
                    <FormDialog
                        title="Import instance"
                        action="Import"
                        onClose={() => setOpen(false)}
                        submit={importInstance}
                    >
                        <InstanceName />
                        <small>
                            This registers {remote} as an unassigned instance.
                            The guest stays unchanged.
                        </small>
                    </FormDialog>
                )}
            </AnimatePresence>
        </>
    );
}
