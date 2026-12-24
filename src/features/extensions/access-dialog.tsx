import { useState } from "react";
import { Users, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { displayName } from "@/features/users/user";
import { useAuth } from "@/features/auth/session";
import { MemberPicker } from "@/features/users/member-search";
import {
    audience,
    configure,
    type Installation,
    type Permissions,
    type Recipient,
} from "./management";

export function AccessDialog({
    item,
    permissions,
    enable,
    changed,
    close,
}: {
    close: () => void;
    changed: (id?: string) => void;
    item: Installation;
    permissions: Permissions;
    enable: boolean;
}) {
    const { user } = useAuth();
    const [all, setAll] = useState(item.all_users);
    const [selected, setSelected] = useState(() => {
        const members = new Map(
            item.members.map((person) => [person.id, person]),
        );
        members.set(user.id, user);
        return item.user_ids.map((id) => members.get(id) ?? { id });
    });
    const has = (id: string) => selected.some((member) => member.id === id);
    function add(person: Recipient) {
        if (!has(person.id)) setSelected([...selected, person]);
    }
    const name = item.manifest.name;
    const accounts = selected.length > 0 && (
        <ul className="vpx-accounts">
            {selected.map((person) => {
                const label =
                    "username" in person
                        ? displayName(person.name, person.username)
                        : "Account ending in " + person.id.slice(-4);
                return (
                    <li key={person.id}>
                        <span>
                            {label}
                            {person.id === user.id && " (you)"}
                        </span>
                        {permissions.manage && (
                            <Button
                                type="button"
                                className="icon-button"
                                variant="ghost"
                                aria-label={"Remove " + label}
                                onClick={() =>
                                    setSelected(
                                        selected.filter(
                                            (other) => other.id !== person.id,
                                        ),
                                    )
                                }
                            >
                                <X size={14} />
                            </Button>
                        )}
                    </li>
                );
            })}
        </ul>
    );
    if (!permissions.manage)
        return (
            <Dialog
                title={name + " access"}
                icon={Users}
                description={audience(item)}
                onClose={close}
            >
                {accounts}
                <div className="dialog-actions">
                    <Button onClick={close}>Done</Button>
                </div>
            </Dialog>
        );

    const empty = !all && !selected.length;
    const disable = item.enabled && empty;
    return (
        <FormDialog
            title={enable ? "Enable " + name + "?" : name + " access"}
            icon={Users}
            description={
                enable
                    ? "Choose who can use this package. Only enable code you trust. It can see what users enter in its pages." +
                      (item.api_url
                          ? " Sign-in uses " + item.api_url + "."
                          : "")
                    : "Choose who can see and use this extension."
            }
            action={
                enable
                    ? "Save and enable"
                    : disable
                      ? "Save and disable"
                      : "Save access"
            }
            disabled={enable && empty}
            onClose={close}
            submit={async () => {
                if (enable && empty) return false;
                await configure(item, {
                    enabled: enable || (item.enabled && !empty),
                    all_users: all,
                    user_ids: all ? [] : selected.map((person) => person.id),
                });
                changed(item.id);
                toast.success(
                    enable
                        ? name + " enabled"
                        : disable
                          ? name + " disabled"
                          : "Access updated",
                );
            }}
        >
            <div className="vpx-audience">
                <Label htmlFor="vpx-everyone">All signed-in users</Label>
                <Switch
                    id="vpx-everyone"
                    checked={all}
                    onCheckedChange={setAll}
                />
            </div>
            {all ? (
                <p className="muted">
                    Includes future accounts. Saving replaces individual
                    selections.
                </p>
            ) : (
                <>
                    <div className="vpx-audience">
                        <strong>Selected users ({selected.length})</strong>
                        {!has(user.id) && (
                            <Button
                                className="secondary"
                                type="button"
                                onClick={() => add(user)}
                            >
                                Add myself
                            </Button>
                        )}
                    </div>
                    {accounts}
                    {permissions.directory ? (
                        <MemberPicker
                            action="Add"
                            status={(person) =>
                                has(person.id) ? "Added" : undefined
                            }
                            onSelect={(person) => {
                                if ("username" in person) add(person);
                            }}
                        />
                    ) : (
                        <p className="muted">
                            You need permission to view users to search for
                            other accounts.
                        </p>
                    )}
                    {disable && (
                        <p className="muted">
                            Removing the last user will disable this extension.
                        </p>
                    )}
                </>
            )}
        </FormDialog>
    );
}
