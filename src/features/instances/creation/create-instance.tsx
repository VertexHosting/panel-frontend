"use client";

import { useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import { Box } from "lucide-react";
import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { field, optional } from "@/lib/form-data";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FormDialog } from "@/components/forms/form-dialog";
import { Text, Toggle } from "@/components/forms/form-fields";
import { deploymentPause, type VNode } from "@/features/vnodes/vnode";
import { locationPause, useLocations } from "@/features/locations/location";
import type { Instance } from "@/features/instances/instance";
import { useInstanceAccess } from "@/features/instances/use-instance-access";
import type { SavedBlueprint } from "@/features/blueprints/blueprint-library";
import { PlacementReview, type Placement } from "./placement";
import { BlueprintInput, useBlueprint } from "./blueprint";
import { InstanceName, Limits } from "./instance-fields";
import { CreationNetworking, creationNetwork } from "./creation-network";
import "@/features/instances/instances.css";

export function CreateInstance({
    node,
    initial,
    onClose,
}: {
    node?: string;
    initial?: SavedBlueprint;
    onClose: () => void;
}) {
    const router = useRouter();
    const can = useInstanceAccess(true);
    const [cursors, setCursors] = useState<string[]>([]);
    const nodes = useApiData<{ vnodes: VNode[]; next_cursor: string | null }>(
        node
            ? null
            : "/vnodes?limit=100" +
                  (cursors.length
                      ? "&before=" + cursors[cursors.length - 1]
                      : ""),
    );
    const [selected, setSelected] = useState(node ?? "");
    const allowLocation =
        !node && can(Permission.LocationsView) && can(Permission.VNodesReport);
    const locations = useLocations(allowLocation);
    const location =
        allowLocation && selected.startsWith("location:")
            ? selected.slice(9)
            : undefined;
    const [review, setReview] = useState<{
        key: string;
        proposal: Placement;
    }>();
    const nodePath = "/vnodes/" + selected;
    const blueprint = useBlueprint(initial);
    const env = blueprint.preview?.environment;
    const source = blueprint.preview
        ? (blueprint.saved?.id ?? blueprint.file?.name)
        : "manual";

    async function createInstance(data: FormData): Promise<false | void> {
        const settings = {
            location_id: location,
            name: field(data, "name"),
            description: optional(data, "description"),
            kind: field(data, "kind"),
            image: field(data, "image"),
            architecture: optional(data, "architecture"),
            cpu: Number(data.get("cpu")),
            memory_mib: Number(data.get("memory_mib")),
            disk_mib: Number(data.get("disk_mib")),
            start: blueprint.active || !!data.get("start"),
            networking: creationNetwork(data),
        };
        // Automatic placement needs a second submit. Recalculate if the inputs changed.
        const key = JSON.stringify([settings, source]);
        if (location && review?.key !== key) {
            setReview(undefined);
            const proposal = await api<Placement>(
                "/instances/placement",
                "POST",
                settings,
            );
            setReview({ key, proposal });
            return false;
        }
        let payload: Record<string, unknown> = settings;
        if (location && review) {
            payload = {
                ...settings,
                expected_vnode_id: review.proposal.vnode_id,
                networking: review.proposal.networking,
            };
        }

        setReview(undefined);
        const instance = await api<Instance>(
            location ? "/instances" : nodePath + "/instances",
            "POST",
            blueprint.payload(data, payload),
        );
        router.push("/admin/instances/" + instance.id);
    }

    const submitLabel = review ? "Confirm and create" : "Review placement";
    return (
        <FormDialog
            title="Create instance"
            icon={Box}
            action={location ? submitLabel : "Create instance"}
            onChange={() => setReview(undefined)}
            disabled={blueprint.blocked}
            wide
            onClose={onClose}
            submit={createInstance}
        >
            {!node && (
                <Label>
                    {allowLocation ? "Placement" : "vNode"}
                    <NativeSelect
                        required
                        value={selected}
                        onChange={(e) => setSelected(e.target.value)}
                    >
                        <option value="">
                            {allowLocation
                                ? "Select a location or vNode"
                                : "Select a vNode"}
                        </option>
                        {allowLocation &&
                            !!locations.data?.locations.length && (
                                <optgroup label="Automatic by location">
                                    {locations.data.locations.map(
                                        (location) => {
                                            const reason =
                                                locationPause(location);
                                            return (
                                                <option
                                                    key={location.id}
                                                    disabled={!!reason}
                                                    value={
                                                        "location:" +
                                                        location.id
                                                    }
                                                >
                                                    {location.label} ·{" "}
                                                    {reason ?? "Automatic"}
                                                </option>
                                            );
                                        },
                                    )}
                                </optgroup>
                            )}
                        <optgroup label="Specific vNode">
                            {nodes.data?.vnodes.map((node) => {
                                const reason = deploymentPause(node);
                                return (
                                    <option
                                        key={node.id}
                                        value={node.id}
                                        disabled={!!reason}
                                    >
                                        {node.label}
                                        {reason && " · " + reason}
                                    </option>
                                );
                            })}
                        </optgroup>
                    </NativeSelect>
                    {location && (
                        <small>
                            vPanel picks the lowest-load vNode that fits your
                            limits and networking in this location.
                        </small>
                    )}
                </Label>
            )}
            {allowLocation && locations.error && (
                <ErrorNotice
                    message={locations.error}
                    retry={locations.refresh}
                />
            )}
            {!location && (cursors.length > 0 || nodes.data?.next_cursor) && (
                <div className="guest-tools">
                    <Button
                        type="button"
                        className="secondary"
                        disabled={!cursors.length}
                        onClick={() => {
                            setSelected("");
                            setCursors(cursors.slice(0, -1));
                        }}
                    >
                        Previous vNodes
                    </Button>
                    <Button
                        type="button"
                        className="secondary"
                        disabled={!nodes.data?.next_cursor}
                        onClick={() => {
                            setSelected("");
                            if (nodes.data?.next_cursor)
                                setCursors([
                                    ...cursors,
                                    nodes.data.next_cursor,
                                ]);
                        }}
                    >
                        More vNodes
                    </Button>
                </div>
            )}
            {nodes.error && (
                <ErrorNotice message={nodes.error} retry={nodes.refresh} />
            )}
            {can(Permission.InstancesReinstall) && (
                <BlueprintInput state={blueprint} />
            )}
            <div className="guest-grid">
                <InstanceName />
                <Label>
                    Type
                    <NativeSelect
                        name="kind"
                        key={source}
                        defaultValue={env?.instance_type ?? "container"}
                    >
                        <option value="container">Container</option>
                        <option value="virtual-machine">Virtual machine</option>
                    </NativeSelect>
                </Label>
            </div>
            <Text
                name="description"
                label="Description"
                placeholder="Production API for the customer portal"
            />
            <div className="guest-grid">
                <Text
                    name="image"
                    label="Linux Containers image"
                    key={source}
                    value={env?.image ?? "debian/13"}
                    required
                />
                <Label>
                    Architecture
                    <NativeSelect
                        name="architecture"
                        key={source}
                        defaultValue={
                            env?.architecture === "any"
                                ? ""
                                : (env?.architecture ?? "")
                        }
                    >
                        <option value="">Host default</option>
                        {[
                            "x86_64",
                            "aarch64",
                            "i686",
                            "armv6l",
                            "armv7l",
                            "armv8l",
                            "ppc",
                            "ppc64",
                            "ppc64le",
                            "s390x",
                            "mips",
                            "mips64",
                            "riscv32",
                            "riscv64",
                            "loongarch64",
                        ].map((x) => (
                            <option key={x}>{x}</option>
                        ))}
                    </NativeSelect>
                </Label>
            </div>
            <Limits
                key={source}
                create
                requirements={blueprint.preview?.requirements}
            />
            <CreationNetworking
                key={selected}
                byLocation={!!location}
                node={
                    !location &&
                    selected &&
                    can(Permission.VNodesView) &&
                    can(Permission.VNodesNetworking)
                        ? nodePath
                        : null
                }
                managed={can(Permission.InstancesInterfaces)}
                publish={
                    can(Permission.VNodesNetworking) &&
                    can(Permission.InstancesNetworking) &&
                    can(Permission.InstancesPorts)
                }
                listeners={blueprint.preview?.network?.ports ?? []}
            />
            {!blueprint.active && (
                <Toggle name="start" label="Start after creation" initial />
            )}
            {location && review && (
                <PlacementReview
                    proposal={review.proposal}
                    onDiscard={() => setReview(undefined)}
                />
            )}
        </FormDialog>
    );
}
