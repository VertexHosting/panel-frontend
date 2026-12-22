"use client";

import { Avatar } from "radix-ui";
import type { UserIdentity } from "@/lib/api";

function initials(user: UserIdentity) {
    return (user.name?.trim() || user.username)
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join("")
        .toUpperCase();
}

export function UserAvatar({
    user,
    className,
    onUnavailable,
}: {
    user: UserIdentity;
    className: string;
    onUnavailable?: (unavailable: boolean) => void;
}) {
    const url = user.use_gravatar === false ? null : user.profile_picture_url;
    return (
        <Avatar.Root key={url} className={className} aria-hidden="true">
            {url && (
                <Avatar.Image
                    className="user-avatar-image"
                    src={url}
                    alt=""
                    referrerPolicy="no-referrer"
                    onLoadingStatusChange={(status) =>
                        onUnavailable?.(status === "error")
                    }
                />
            )}
            <Avatar.Fallback>{initials(user)}</Avatar.Fallback>
        </Avatar.Root>
    );
}
