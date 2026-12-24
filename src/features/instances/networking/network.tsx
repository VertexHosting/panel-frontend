"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import { Confirm } from "@/components/dialogs";
import { Skeleton, ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/forms/form-dialog";
import { JsonDetails } from "@/components/forms/form-fields";
import type { InstancePanelProps } from "@/features/instances/instance";
import {
    v6,
    type GuestNetwork,
    type Assignment,
} from "@/features/allocations/allocations";
import { AllocationRow } from "./allocations";
import {
    PickAllocation,
    RenameAllocation,
    ReleaseAllocation,
} from "./allocation-dialogs";
import {
    interfaceBody,
    InterfaceFields,
    useInterfaceOptions,
} from "./network-interface";
import { ForwardFields, portForwardBody } from "./port-forward";

export function Networking({ base, can, row, advanced }: InstancePanelProps) {
    const path = base + "/networking";
    const result = usePolledApiData<GuestNetwork>(path, 30000, true);
    const [add, setAdd] = useState<"" | "interfaces" | "ports" | "allocation">(
        "",
    );
    const [remove, setRemove] = useState<string>();
    const [rename, setRename] = useState<Assignment>();
    const [release, setRelease] = useState<Assignment>();
    const node = "/vnodes/" + row.admin?.vnode_id;
    const options = useInterfaceOptions(add === "interfaces" ? node : null);
    const data = result.data;
    const manage =
        row.admin &&
        can(Permission.VNodesNetworking) &&
        can(Permission.VNodesView);
    if (!data)
        return result.error ? (
            <ErrorNotice message={result.error} retry={result.refresh} />
        ) : (
            <Skeleton />
        );
    const guest = { id: row.id, name: row.name, networking: data };

    async function saveNetwork(form: FormData) {
        if (add !== "interfaces" && add !== "ports") return;
        const body =
            add === "interfaces" ? interfaceBody(form) : portForwardBody(form);
        await api(path + "/" + add, "POST", body);
        void result.refresh();
    }

    async function detachInterface() {
        if (!remove) return;
        await api(path + "/interfaces/" + encodeURIComponent(remove), "DELETE");
        void result.refresh();
    }

    return (
        <>
            {result.error && (
                <ErrorNotice message={result.error} retry={result.refresh} />
            )}
            {data.creation_error && (
                <ErrorNotice message={data.creation_error} />
            )}
            <section className="guest-card guest-allocations">
                <div className="guest-bar">
                    <h2>Allocations</h2>
                    {manage && can(Permission.InstancesPorts) && (
                        <div className="guest-tools">
                            <Button
                                className="secondary"
                                disabled={
                                    !data.interfaces.length || !!result.error
                                }
                                onClick={() => setAdd("ports")}
                            >
                                Forward manually
                            </Button>
                            <Button
                                disabled={
                                    !data.interfaces.length || !!result.error
                                }
                                onClick={() => setAdd("allocation")}
                            >
                                Assign allocation
                            </Button>
                        </div>
                    )}
                </div>
                {!data.ports.length && (
                    <p className="muted">No public ports assigned</p>
                )}
                {data.ports.map((item) => (
                    <AllocationRow
                        key={item.name}
                        item={item}
                        admin={!!row.admin}
                        actions={
                            manage &&
                            can(Permission.InstancesPorts) &&
                            !result.error
                                ? { rename: setRename, release: setRelease }
                                : undefined
                        }
                    />
                ))}
            </section>
            <section className="guest-card">
                <div className="guest-bar">
                    <h2>Interfaces</h2>
                    {manage && can(Permission.InstancesInterfaces) && (
                        <Button
                            disabled={!!result.error}
                            className="secondary"
                            onClick={() => setAdd("interfaces")}
                        >
                            Attach interface
                        </Button>
                    )}
                </div>
                {!data.interfaces.length && (
                    <p className="muted">No managed interfaces</p>
                )}
                {data.interfaces.map((item) => (
                    <div className="guest-bar" key={item.name}>
                        <div>
                            <strong>{item.display_name ?? item.name}</strong> ·{" "}
                            {item.state}
                            <small>{item.network}</small>
                            {item.addresses
                                .slice()
                                .sort(
                                    (a, b) =>
                                        Number(v6(b.address)) -
                                        Number(v6(a.address)),
                                )
                                .map((a) => (
                                    <code key={a.address}>
                                        {a.address} · {a.pool}
                                    </code>
                                ))}
                        </div>
                        {manage && can(Permission.InstancesInterfaces) && (
                            <Button
                                className="secondary"
                                disabled={!!result.error}
                                onClick={() => setRemove(item.name)}
                            >
                                Detach
                            </Button>
                        )}
                    </div>
                ))}
            </section>
            {advanced && !!data.incus_devices && (
                <JsonDetails
                    title="Incus network devices"
                    data={data.incus_devices}
                />
            )}
            <AnimatePresence>
                {rename && (
                    <RenameAllocation
                        claim={{ guest, assignment: rename }}
                        close={() => setRename(undefined)}
                        refresh={result.refresh}
                    />
                )}
                {release && (
                    <ReleaseAllocation
                        claim={{ guest, assignment: release }}
                        close={() => setRelease(undefined)}
                        refresh={result.refresh}
                    />
                )}
                {add === "allocation" && (
                    <PickAllocation
                        base={node}
                        guest={guest}
                        close={() => setAdd("")}
                        refresh={result.refresh}
                    />
                )}
                {(add === "interfaces" || add === "ports") && (
                    <FormDialog
                        title={
                            add === "interfaces"
                                ? "Attach interface"
                                : "Forward port"
                        }
                        action="Save"
                        disabled={
                            add === "interfaces" &&
                            (options.loading || !options.bridges.length)
                        }
                        onClose={() => setAdd("")}
                        submit={saveNetwork}
                    >
                        {add === "interfaces" ? (
                            options.loading ? (
                                <Skeleton />
                            ) : (
                                <>
                                    {options.error && (
                                        <ErrorNotice message={options.error} />
                                    )}
                                    <InterfaceFields
                                        options={options}
                                        name={"eth" + data.interfaces.length}
                                    />
                                </>
                            )
                        ) : (
                            <ForwardFields
                                node={node}
                                interfaces={data.interfaces}
                            />
                        )}
                    </FormDialog>
                )}
                {remove && (
                    <Confirm
                        title={"Remove " + remove + "?"}
                        action="Remove"
                        description="This releases its allocation and may disconnect clients."
                        confirmation={remove}
                        onClose={() => setRemove(undefined)}
                        onConfirm={detachInterface}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
