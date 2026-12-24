"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Tabs } from "radix-ui";
import { AnimatePresence } from "motion/react";
import { BookOpen, ChevronDown, FilePenLine, Upload } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { Confirm } from "@/components/dialogs";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
    MotionTabList,
    NavigationIndicator,
} from "@/components/navigation/indicator";
import { useAuth } from "@/features/auth/session";
import { BlueprintActions } from "@/features/blueprints/blueprint-actions";
import { BlueprintDetails } from "@/features/blueprints/blueprint-details";
import { BlueprintUpload } from "@/features/blueprints/blueprint-upload";
import {
    BlueprintLibrary,
    type SavedBlueprint,
} from "@/features/blueprints/blueprint-library";
import { CreateInstance } from "@/features/instances/creation/create-instance";
import { BlueprintRepository } from "@/features/blueprints/blueprint-repository";
import {
    downloadBlueprint,
    uploadBlueprint,
    type OfficialBlueprint,
} from "@/features/blueprints/repository-api";

type Action =
    | { kind: "upload" }
    | { kind: "details" | "delete" | "create"; item: SavedBlueprint };

export default function Blueprints() {
    const { access } = useAuth();
    const can = (bit: number) => hasPermission(access, bit);
    const canUpload = can(Permission.BlueprintsUpload);
    const canDownload = can(Permission.BlueprintsDownload);
    const canDelete = can(Permission.BlueprintsDelete);
    const canCreate = [
        Permission.VNodesView,
        Permission.InstancesView,
        Permission.InstancesCreate,
        Permission.InstancesReinstall,
        Permission.BlueprintsUse,
    ].every(can);
    const [action, setAction] = useState<Action | null>(null);
    const [revision, setRevision] = useState(0);
    const [tab, setTab] = useState("Library");
    const indicatorId = useId();
    const [importing, setImporting] = useState<string | null>(null);
    const close = () => setAction(null);
    const reload = () => setRevision((value) => value + 1);
    const view = (item: SavedBlueprint) => setAction({ kind: "details", item });

    async function deleteBlueprint(item: SavedBlueprint) {
        await api("/blueprints/" + item.id, "DELETE");
        toast.success("Package deleted");
        reload();
    }

    function rowActions(item: SavedBlueprint) {
        return (
            <BlueprintActions
                item={item}
                canUpload={canUpload}
                canDownload={canDownload}
                onDelete={
                    canDelete
                        ? () => setAction({ kind: "delete", item })
                        : undefined
                }
            />
        );
    }

    async function importBlueprint(item: OfficialBlueprint) {
        if (importing || !canUpload) return;
        setImporting(item.sha256);
        try {
            const file = await downloadBlueprint(item);
            const saved = await uploadBlueprint(file);
            toast.success(saved.name + " " + saved.version + " imported");
            reload();
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Couldn’t import the blueprint.",
            );
        } finally {
            setImporting(null);
        }
    }

    return (
        <>
            <PageHeader
                title="Blueprints"
                actions={
                    canUpload && (
                        <>
                            <Button className="secondary" asChild>
                                <Link href="/admin/blueprints/editor">
                                    <FilePenLine /> Open blueprint editor
                                </Link>
                            </Button>
                            <Button
                                onClick={() => setAction({ kind: "upload" })}
                            >
                                <Upload />
                                Upload blueprint
                            </Button>
                        </>
                    )
                }
            />
            <Tabs.Root value={tab} onValueChange={setTab}>
                <div className="guest">
                    <MotionTabList
                        layoutScroll
                        className="guest-tabs sliding-tabs"
                        aria-label="Blueprints"
                    >
                        {["Library", "Official repository"].map((name) => (
                            <Tabs.Trigger key={name} value={name}>
                                {tab === name && (
                                    <NavigationIndicator
                                        layoutId={indicatorId}
                                        className="tab-indicator"
                                    />
                                )}
                                {name}
                            </Tabs.Trigger>
                        ))}
                    </MotionTabList>
                </div>
                <Tabs.Content value="Library">
                    <BlueprintGuide />
                    <BlueprintLibrary
                        key={revision}
                        onSelect={view}
                        actions={
                            canDownload || canDelete ? rowActions : undefined
                        }
                    />
                </Tabs.Content>
                <Tabs.Content value="Official repository">
                    <BlueprintRepository
                        revision={revision}
                        importing={importing}
                        onImport={canUpload ? importBlueprint : undefined}
                        onView={view}
                    />
                </Tabs.Content>
            </Tabs.Root>
            <AnimatePresence mode="wait">
                {action?.kind === "upload" && (
                    <BlueprintUpload
                        key="upload"
                        onClose={close}
                        onSaved={reload}
                    />
                )}
                {action?.kind === "details" && (
                    <BlueprintDetails
                        key="details"
                        item={action.item}
                        onClose={close}
                        onCreate={
                            canCreate
                                ? () =>
                                      setAction({
                                          kind: "create",
                                          item: action.item,
                                      })
                                : undefined
                        }
                    />
                )}
                {action?.kind === "create" && (
                    <CreateInstance
                        key="create"
                        initial={action.item}
                        onClose={close}
                    />
                )}
                {action?.kind === "delete" && (
                    <Confirm
                        key="delete"
                        title="Delete blueprint?"
                        description={`This permanently removes ${action.item.filename} (${action.item.version}, ${action.item.sha256.slice(0, 10)}) from the library. Existing instances keep their installed files.`}
                        action="Delete package"
                        onClose={close}
                        onConfirm={() => deleteBlueprint(action.item)}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function BlueprintGuide() {
    return (
        <details className="bp-guide">
            <summary>
                <BookOpen size={19} />
                <span>
                    <strong>Vertex Blueprint Packages</strong>
                    <small>
                        A .vbp file describes how to install and run one or more
                        applications inside an instance.
                    </small>
                </span>
                <ChevronDown size={17} />
            </summary>
            <div>
                <p>
                    Open the blueprint editor and pick a template or a saved
                    blueprint. Choose your files, startup settings and suggested
                    resources, then review and save.
                </p>
                <p>
                    Upload a package once, then select it when creating or
                    reinstalling an instance. Review the defaults, fill in
                    variables and choose which ports to publish. vPanel sends
                    the resolved instructions to vNode.
                </p>
                <p>
                    <strong>Only install packages you trust.</strong> Uploading
                    and previewing run no scripts. During installation, the
                    installer runs as root inside the guest. Reinstalling can
                    change existing files.
                </p>
            </div>
        </details>
    );
}
