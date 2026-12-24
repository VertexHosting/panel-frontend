"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { Instance } from "./instance";

export function canFavorite(instance: Instance) {
    return (
        !instance.suspended &&
        (!instance.admin || instance.admin.can_view_workspace)
    );
}

export function FavoriteButton({
    instance,
    onSaved,
}: {
    instance: Instance;
    onSaved: () => Promise<void>;
}) {
    const [pending, setPending] = useState<boolean | null>(null);
    const starred = pending ?? instance.is_favorite;

    async function toggle() {
        if (pending !== null) return;

        const next = !starred;
        const action = next ? "favorite" : "unfavorite";
        setPending(next);
        try {
            await api(
                "/me/instances/" +
                    encodeURIComponent(instance.id) +
                    "/" +
                    action,
                "POST",
            );
            await onSaved();
        } catch (error) {
            toast.error("Couldn’t update favorites", {
                description: error instanceof Error ? error.message : undefined,
            });
        } finally {
            setPending(null);
        }
    }

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className="icon-button instance-favorite"
            aria-label={"Favorite " + instance.name}
            aria-pressed={starred}
            aria-busy={pending !== null}
            aria-disabled={pending !== null}
            title={starred ? "Remove from favorites" : "Add to favorites"}
            onClick={toggle}
        >
            <Star
                className="size-[18px]"
                fill={starred ? "currentColor" : "none"}
            />
        </Button>
    );
}
