"use client";

import { hasPermission, Permission } from "@/lib/permissions";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/session";

export type PermissionDetails = {
    bit: number;
    name: string;
    description: string;
    available: boolean;
    instance_scoped: boolean;
};

export function human(value: string) {
    return value
        .split(/[._-]/)
        .map((part, i) =>
            i === 0 ? part[0].toUpperCase() + part.slice(1) : part,
        )
        .join(" ")
        .replace(/\bVnodes\b|\bvnodes\b/g, "vNodes")
        .replace(/\bVnode\b|\bvnode\b/g, "vNode")
        .replace(/^Api keys/, "API keys")
        .replace(/^Panel api keys/, "Panel API keys");
}
export function PermissionList({
    catalog,
    search,
    everyone,
    panelInstances = true,
    panelOnly = false,
    editable,
    mask,
    instanceMask,
    setMask,
    setInstanceMask,
}: {
    catalog: PermissionDetails[];
    search: string;
    everyone: boolean;
    panelInstances?: boolean;
    panelOnly?: boolean;
    editable: boolean;
    mask: bigint;
    instanceMask: bigint;
    setMask: (value: bigint) => void;
    setInstanceMask: (value: bigint) => void;
}) {
    const { access } = useAuth();
    const instanceLimit = BigInt(access.effective_instance_permissions ?? "0");
    const query = search.trim().toLowerCase();
    const matches = catalog.filter(
        ({ available, name, description }) =>
            available &&
            [name, human(name), description].some((text) =>
                text.toLowerCase().includes(query),
            ),
    );
    const enabled = matches.filter(
        ({ bit }) => ((mask | instanceMask) & (1n << BigInt(bit))) !== 0n,
    );
    const groups = new Map<string, PermissionDetails[]>();
    for (const permission of matches) {
        const group = permission.name.split(".")[0];
        const rows = groups.get(group) ?? [];
        rows.push(permission);
        groups.set(group, rows);
    }

    function row(permission: PermissionDetails) {
        const bit = 1n << BigInt(permission.bit);
        const instances = permission.name.startsWith("instances.");
        const name = human(permission.name.replace(/^instances\./, ""));
        const label = (
            <span>
                <strong>{name}</strong>
                <small>{permission.description}</small>
            </span>
        );
        const panel = (
            <Checkbox
                aria-label={instances ? name + " · All instances" : name}
                checked={(mask & bit) !== 0n}
                disabled={
                    !editable ||
                    (instances && !panelInstances) ||
                    !hasPermission(access, permission.bit) ||
                    (everyone && permission.bit === Permission.Administrator)
                }
                onCheckedChange={(checked) =>
                    setMask(checked === true ? mask | bit : mask & ~bit)
                }
            />
        );
        if (!instances || panelOnly) {
            return (
                <Label key={permission.bit} className="permission-row">
                    {panel}
                    {label}
                </Label>
            );
        }

        return (
            <div
                key={permission.bit}
                className="permission-row permission-scopes"
            >
                {label}
                {permission.instance_scoped ? (
                    <Label>
                        <Checkbox
                            aria-label={name + " · Own and shared instances"}
                            checked={(instanceMask & bit) !== 0n}
                            disabled={!editable || (instanceLimit & bit) === 0n}
                            onCheckedChange={(checked) =>
                                setInstanceMask(
                                    checked === true
                                        ? instanceMask | bit
                                        : instanceMask & ~bit,
                                )
                            }
                        />
                    </Label>
                ) : (
                    <span title="Admin only" aria-label="Admin only">
                        —
                    </span>
                )}
                <Label>{panel}</Label>
            </div>
        );
    }

    if (!catalog.length)
        return (
            <p className="muted">
                Permission details are unavailable. Close this dialog and
                refresh the page to try again.
            </p>
        );
    if (!matches.length)
        return <p className="muted">No matching permissions.</p>;
    return (
        <>
            <p className="muted permission-count">
                {matches.length} permissions · {enabled.length} enabled
            </p>
            <div className="permission-list">
                {Array.from(groups, ([group, permissions]) => (
                    <div key={group}>
                        {group === "instances" && !panelOnly ? (
                            <>
                                <p className="permission-scope-note">
                                    Enable View in each scope you use. Workspace
                                    members also need a matching workspace
                                    grant. Access to all instances requires
                                    admin panel access.
                                </p>
                                <h3 className="permission-category permission-scopes">
                                    Instances
                                    <span>Own &amp; shared</span>
                                    <span>All instances</span>
                                </h3>
                            </>
                        ) : (
                            <h3 className="permission-category">
                                {human(group)}
                            </h3>
                        )}
                        {permissions.map(row)}
                    </div>
                ))}
            </div>
        </>
    );
}
