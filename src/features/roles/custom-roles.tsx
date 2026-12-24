import { useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { ChevronRight, GripVertical, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, canManageRole, Permission } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import type { Role } from "./role";

type Props = {
    roles: Role[];
    onOpen: (role: Role) => void;
    onDelete: (role: Role) => void;
    onReordered: () => Promise<void>;
};

export function CustomRoles({ roles, onOpen, onDelete, onReordered }: Props) {
    const { access } = useAuth();
    const [reordering, setReordering] = useState(false);
    const [dropTarget, setDropTarget] = useState<string | null>(null);
    const drag = useRef<{ role: Role; target: Role | null } | null>(null);

    function canMove(role: Role) {
        return (
            hasPermission(access, Permission.RolesReorder) &&
            role.kind === "custom" &&
            canManageRole(access, role)
        );
    }

    async function moveRole(role: Role, target: Role) {
        if (
            reordering ||
            role.id === target.id ||
            !canMove(role) ||
            !canMove(target)
        )
            return;
        setReordering(true);
        try {
            await api(`/roles/${role.id}/position`, "PATCH", {
                position: target.position,
            });
            await onReordered();
            toast.success("Role order updated.");
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setReordering(false);
        }
    }

    function startDrag(event: PointerEvent<HTMLButtonElement>, role: Role) {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { role, target: null };
    }

    function updateDrag(event: PointerEvent<HTMLButtonElement>) {
        if (!drag.current) return;
        // The handle captured the pointer, so look up the row under it by coordinates.
        const element = document.elementFromPoint(event.clientX, event.clientY);
        const id = element
            ?.closest("[data-role-id]")
            ?.getAttribute("data-role-id");
        const target = roles.find((item) => item.id === id);
        drag.current.target = target && canMove(target) ? target : null;
        setDropTarget(drag.current.target?.id ?? null);
    }

    function cancelDrag() {
        drag.current = null;
        setDropTarget(null);
    }

    function finishDrag() {
        const current = drag.current;
        cancelDrag();
        if (current?.target) void moveRole(current.role, current.target);
    }

    function moveWithKeyboard(
        event: KeyboardEvent<HTMLButtonElement>,
        role: Role,
    ) {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const index = roles.findIndex((item) => item.id === role.id);
        const target = roles[index + (event.key === "ArrowUp" ? -1 : 1)];
        if (target) void moveRole(role, target);
    }

    const customRoles = roles.filter((role) => role.kind === "custom");
    return (
        <>
            <h2 className="custom-roles-title">Roles</h2>
            <div className="resource-list">
                {customRoles.map((role) => (
                    <div
                        className={`resource-row role-reorder-row ${dropTarget === role.id ? "role-drop-target" : ""}`}
                        key={role.id}
                        data-role-id={role.id}
                    >
                        {canMove(role) ? (
                            <Button
                                className="icon-button role-drag-handle"
                                disabled={reordering}
                                aria-label={`Reorder ${role.name}`}
                                title="Drag to reorder · arrow keys to move"
                                onPointerDown={(event) =>
                                    startDrag(event, role)
                                }
                                onPointerMove={updateDrag}
                                onPointerCancel={cancelDrag}
                                onPointerUp={finishDrag}
                                onKeyDown={(event) =>
                                    moveWithKeyboard(event, role)
                                }
                            >
                                <GripVertical size={17} />
                            </Button>
                        ) : (
                            <span
                                className="role-fixed"
                                title="Fixed hierarchy"
                            >
                                <LockKeyhole size={15} />
                            </span>
                        )}
                        <div className="resource-title">
                            <strong>{role.name}</strong>
                            <small>{role.description ?? "Custom role"}</small>
                        </div>
                        {canManageRole(access, role) &&
                            hasPermission(access, Permission.RolesDelete) && (
                                <Button
                                    className="text-button destructive"
                                    onClick={() => onDelete(role)}
                                >
                                    Delete
                                </Button>
                            )}
                        <Button
                            className="secondary"
                            onClick={() => onOpen(role)}
                        >
                            View role <ChevronRight size={14} />
                        </Button>
                    </div>
                ))}
            </div>
        </>
    );
}
