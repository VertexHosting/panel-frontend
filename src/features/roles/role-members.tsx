import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Tabs } from "radix-ui";
import { Plus, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
    MemberProfileCard,
    memberLabel,
    type ProfileMember,
} from "@/features/users/member-profile";
import {
    MemberPicker,
    MemberSearchInput,
    useMemberFilter,
    type SearchResult,
} from "@/features/users/member-search";
import type { Role } from "./role";

type RoleMember = ProfileMember & { assigned_at: string };
type MemberPage = {
    members: RoleMember[];
    next_cursor: string | null;
};
type PendingChange = {
    action: "assign" | "remove";
    id: string;
    name: string;
};
type Props = {
    role: Role;
    canView: boolean;
    canAssign: boolean;
    canRemove: boolean;
    onSaved: () => void;
};

// Membership changes take effect immediately, independently of the role settings form.
export function RoleMembers({
    role,
    canView,
    canAssign,
    canRemove,
    onSaved,
}: Props) {
    const [assigning, setAssigning] = useState(false);
    const [pickerVersion, setPickerVersion] = useState(0);
    const [pending, setPending] = useState<PendingChange | null>(null);
    const { search, setSearch, query, cursors, setCursors } = useMemberFilter();
    const cursor = cursors.at(-1);
    const params = new URLSearchParams({ limit: "50" });
    if (cursor) params.set("before", cursor);
    if (query) params.set("q", query);
    const members = useApiData<MemberPage>(
        canView ? `/roles/${role.id}/members?${params}` : null,
    );
    const nextCursor = members.data?.next_cursor;
    const picking = canAssign && (!canView || assigning);

    function requestAssignment(item: SearchResult) {
        if (!("username" in item)) return;
        setPending({ action: "assign", id: item.id, name: memberLabel(item) });
    }

    function requestRemoval(member: RoleMember) {
        setPending({
            action: "remove",
            id: member.user_id,
            name: memberLabel(member),
        });
    }

    async function applyChange(change: PendingChange) {
        await api(
            `/users/${change.id}/roles/${role.id}`,
            change.action === "remove" ? "DELETE" : "PUT",
            {},
        );
        toast.success("Member access updated.");
        setAssigning(false);
        setPickerVersion((v) => v + 1);

        if (change.action === "assign") {
            setSearch("");
            setCursors([]);
        } else if (members.data?.members.length === 1 && cursors.length) {
            // The last member on this page is gone. Go back one page.
            setCursors((old) => old.slice(0, -1));
        }
        void members.refresh();
        onSaved();
    }

    function memberList() {
        if (members.loading) return <Skeleton />;
        if (members.error)
            return (
                <ErrorNotice message={members.error} retry={members.refresh} />
            );
        if (!members.data?.members.length) {
            return (
                <p className="role-member-empty muted" role="status">
                    {query
                        ? "No members match this search."
                        : "No members assigned yet."}
                </p>
            );
        }
        return (
            <ul className="role-member-list" aria-label="Role members">
                {members.data.members.map((member) => (
                    <li key={member.user_id} className="member-row">
                        <MemberProfileCard member={member} />
                        {canRemove && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="icon-button role-member-remove"
                                aria-label={`Remove role from ${memberLabel(member)}`}
                                title="Remove role"
                                onClick={() => requestRemoval(member)}
                            >
                                <UserMinus size={16} />
                            </Button>
                        )}
                    </li>
                ))}
            </ul>
        );
    }

    function tabContent() {
        if (picking) {
            return (
                <>
                    <div className="role-member-toolbar">
                        <h3>Assign member</h3>
                        {canView && (
                            <Button
                                type="button"
                                className="text-button"
                                onClick={() => setAssigning(false)}
                            >
                                Back to members
                            </Button>
                        )}
                    </div>
                    <MemberPicker
                        key={pickerVersion}
                        action="Assign"
                        roleId={canView ? role.id : undefined}
                        status={(item) =>
                            "assigned" in item && item.assigned
                                ? "Assigned"
                                : undefined
                        }
                        onSelect={requestAssignment}
                    />
                </>
            );
        }
        if (!canView)
            return (
                <p className="muted">
                    You don’t have permission to view members.
                </p>
            );
        return (
            <>
                <div className="role-member-toolbar">
                    <MemberSearchInput
                        aria-label="Search role members by name or username"
                        placeholder="Search members"
                        value={search}
                        onChange={setSearch}
                        busy={
                            members.loading ||
                            members.refreshing ||
                            search.trim() !== query
                        }
                    />
                    {canAssign && (
                        <Button
                            type="button"
                            className="secondary"
                            aria-label="Assign member"
                            onClick={() => setAssigning(true)}
                        >
                            <Plus /> Assign
                        </Button>
                    )}
                </div>
                {memberList()}
                {(cursors.length > 0 || nextCursor) && (
                    <div className="pagination">
                        <span className="muted">Page {cursors.length + 1}</span>
                        <Button
                            className="secondary"
                            disabled={!cursors.length || members.loading}
                            onClick={() =>
                                setCursors((old) => old.slice(0, -1))
                            }
                        >
                            Previous
                        </Button>
                        <Button
                            className="secondary"
                            disabled={!nextCursor || members.loading}
                            onClick={() => {
                                if (nextCursor)
                                    setCursors((old) => [...old, nextCursor]);
                            }}
                        >
                            Next
                        </Button>
                    </div>
                )}
            </>
        );
    }

    const removing = pending?.action === "remove";
    return (
        <>
            <Tabs.Content value="members" className="role-members">
                {tabContent()}
            </Tabs.Content>
            <AnimatePresence propagate>
                {pending && (
                    <Confirm
                        title={
                            removing ? "Remove member’s role?" : "Assign role?"
                        }
                        description={
                            removing
                                ? `Remove ${role.name} from ${pending.name}?`
                                : `Give ${pending.name} the permissions of ${role.name}?`
                        }
                        action={removing ? "Remove role" : "Assign role"}
                        onClose={() => setPending(null)}
                        onConfirm={() => applyChange(pending)}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
