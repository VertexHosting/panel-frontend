"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, displayName } from "@/lib/api";
import { field, instanceLabel, type Instance } from "@/lib/instances";
import {
    flag,
    groups,
    has,
    permissions,
    requires,
    visibleInstances,
    type Member,
    type Details,
    type Override,
} from "@/lib/workspaces";
import { ErrorNotice, Skeleton } from "../common";
import { Form, Text } from "../instances/forms";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { NativeSelect } from "../ui/native-select";
import { Switch } from "../ui/switch";

type Props = {
    data: Details;
    member?: Member;
    onClose: () => void;
    refresh: () => void;
};

export function MemberForm({ data, member, onClose, refresh }: Props) {
    const w = data.workspace;
    const [mask, setMask] = useState(
        member
            ? BigInt(member.permissions)
            : BigInt(data.grantable) & (flag(112) | flag(137)),
    );
    const path = "/workspaces/" + w.id;
    function change(bit: number, enabled: boolean) {
        let next = mask;
        if (enabled) {
            next |= flag(bit);
            for (const parent of requires(bit)) next |= flag(parent);
        } else {
            next &= ~flag(bit);
            for (const [child] of permissions)
                if (requires(child).includes(bit)) next &= ~flag(child);
        }
        setMask(next);
    }
    return (
        <Form
            title={
                member
                    ? "Access for " + displayName(member.name, member.username)
                    : "Invite member"
            }
            action={member ? "Save changes" : "Send invitation"}
            onClose={onClose}
            wide
            submit={async (form) => {
                const body = { permissions: mask.toString() };
                if (member)
                    await api(path + "/members/" + member.user_id, "PUT", body);
                else
                    await api(path + "/invitations", "POST", {
                        ...body,
                        identifier: field(form, "identifier"),
                    });
                toast.success(
                    member ? "Permissions updated" : "Invitation sent",
                );
                refresh();
            }}
        >
            {!member && (
                <>
                    <Text
                        name="identifier"
                        label="Username or email"
                        placeholder="@username or name@example.com"
                        required
                    />
                    <small>
                        They’ll see an invitation in the panel for seven days.
                        Access starts when they accept.
                    </small>
                </>
            )}
            <div className="guest-bar">
                <strong>Workspace permissions</strong>
                <Button
                    type="button"
                    className="secondary"
                    onClick={() => setMask(0n)}
                >
                    Clear all
                </Button>
            </div>
            <small>
                These permissions apply to current and future instances. Use
                overrides for exceptions. Leave all guest permissions off to
                share only specific instances after the member joins.
            </small>
            {groups.map((g) => (
                <div key={g.title} className="space-flags">
                    <h3>{g.title}</h3>
                    {g.items.map(([bit, label]) => (
                        <Label key={bit} className="guest-toggle">
                            {label}
                            <Switch
                                checked={has(mask, bit)}
                                disabled={!has(data.grantable, bit)}
                                onCheckedChange={(v) => change(bit, v)}
                            />
                        </Label>
                    ))}
                </div>
            ))}
            {[123, 124, 129, 133].some((b) => has(mask, b)) && (
                <p className="space-warning">
                    These grants can give root access inside the guest,
                    including access to its data.
                </p>
            )}
            {member && (
                <small>
                    Existing overrides are preserved. Changing a member’s
                    permissions cancels invitations they sent that haven’t been
                    accepted.
                </small>
            )}
        </Form>
    );
}

export function Exceptions({
    data,
    member,
    onClose,
    refresh,
}: Props & { member: Member }) {
    const [rows, setRows] = useState<Instance[]>();
    const [selected, setSelected] = useState("");
    const [error, setError] = useState("");
    const id = data.workspace.id;
    useEffect(() => {
        let ignore = false;
        visibleInstances(id)
            .then((items) => {
                if (!ignore) setRows(items);
            })
            .catch((e) => {
                if (!ignore) setError(e.message);
            });
        return () => {
            ignore = true;
        };
    }, [id]);
    const current = rows?.find((r) => r.id === selected) ?? rows?.[0];
    const existing = data.overrides.filter((o) => o.user_id === member.user_id);
    const entry = existing.find((o) => o.instance_id === current?.id);
    return (
        <OverrideForm
            key={current?.id ?? "pending"}
            current={current}
            initial={entry}
            data={data}
            member={member}
            refresh={refresh}
            onClose={onClose}
        >
            {error ? (
                <ErrorNotice message={error} />
            ) : !rows ? (
                <Skeleton />
            ) : !rows.length ? (
                <p>No visible instances in this workspace.</p>
            ) : (
                <Label>
                    Instance
                    <NativeSelect
                        value={current?.id}
                        onChange={(e) => setSelected(e.target.value)}
                    >
                        {rows.map((r) => (
                            <option key={r.id} value={r.id}>
                                {instanceLabel(r, rows)}
                                {existing.some((o) => o.instance_id === r.id)
                                    ? " · Customized"
                                    : ""}
                            </option>
                        ))}
                    </NativeSelect>
                </Label>
            )}
        </OverrideForm>
    );
}

function OverrideForm({
    data,
    member,
    current,
    initial,
    children,
    onClose,
    refresh,
}: Props & {
    member: Member;
    current?: Instance;
    initial?: Override;
    children: React.ReactNode;
}) {
    const [allow, setAllow] = useState(BigInt(initial?.allowed ?? "0"));
    const [deny, setDeny] = useState(BigInt(initial?.denied ?? "0"));
    const inherited = BigInt(member.permissions);
    const effective = (inherited | allow) & ~deny;
    const enabled = (bit: number) =>
        has(effective, bit) &&
        requires(bit).every((parent) => has(effective, parent));
    const set = (bit: number, state: string) => {
        let a = allow & ~flag(bit),
            d = deny & ~flag(bit);
        if (state === "allow") {
            a |= flag(bit);
            for (const parent of requires(bit)) {
                d &= ~flag(parent);
                if (!has(inherited, parent)) a |= flag(parent);
            }
        }
        if (state === "deny") d |= flag(bit);
        setAllow(a);
        setDeny(d);
    };
    return (
        <Form
            title={"Overrides for " + displayName(member.name, member.username)}
            wide
            action="Save for this instance"
            disabled={!current}
            onClose={onClose}
            submit={async () => {
                if (!current) throw new Error("Choose an instance.");
                await api(
                    "/workspaces/" +
                        data.workspace.id +
                        "/members/" +
                        member.user_id +
                        "/instances/" +
                        current.id,
                    "PUT",
                    { allowed: allow.toString(), denied: deny.toString() },
                );
                toast.success("Instance access updated");
                refresh();
            }}
        >
            {children}
            {current && (
                <>
                    <div className="guest-bar">
                        <small>Inherit follows workspace permissions.</small>
                        <Button
                            type="button"
                            className="secondary"
                            onClick={() => {
                                setAllow(0n);
                                setDeny(0n);
                            }}
                        >
                            Reset all
                        </Button>
                    </div>
                    {groups.slice(0, -1).map((group) => (
                        <div key={group.title} className="space-flags">
                            <h3>{group.title}</h3>
                            {group.items.map(([bit, label]) => {
                                const state = has(allow, bit)
                                    ? "allow"
                                    : has(deny, bit)
                                      ? "deny"
                                      : "inherit";
                                const blocked =
                                    has(effective, bit) && !enabled(bit);
                                return (
                                    <div key={bit} className="space-override">
                                        <span>
                                            {label}
                                            <small data-active={enabled(bit)}>
                                                {enabled(bit)
                                                    ? "Allowed"
                                                    : blocked
                                                      ? "Blocked by a required view permission"
                                                      : "Denied"}
                                            </small>
                                        </span>
                                        <NativeSelect
                                            aria-label={label}
                                            value={state}
                                            disabled={!has(data.grantable, bit)}
                                            onChange={(e) =>
                                                set(bit, e.target.value)
                                            }
                                        >
                                            <option value="inherit">
                                                Inherit
                                            </option>
                                            <option value="allow">Allow</option>
                                            <option value="deny">Deny</option>
                                        </NativeSelect>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                    {[123, 124, 129, 133].some(enabled) && (
                        <p className="space-warning">
                            This member can gain root access on {current.name}.
                        </p>
                    )}
                    <small>
                        Saving changes cancels outstanding invitations sent by
                        this member. Only the selected instance is saved.
                    </small>
                </>
            )}
        </Form>
    );
}
