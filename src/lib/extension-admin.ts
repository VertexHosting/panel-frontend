import { api, writeRevision, type User } from "./api";
import { allowed, type Access } from "./auth";
import type { Extension } from "./extensions";

export type Recipient = Pick<User, "id" | "name" | "username">;
export type Hosting = { origin: string | null; revision: string };
export type Installation = {
    id: string;
    revision: string;
    manifest: Extension;
    enabled: boolean;
    all_users: boolean;
    user_ids: string[];
    members: Recipient[];
    api_url: string | null;
    has_secret: boolean;
    sha256: string;
    size_bytes: number;
};

type Saved = { id: string; revision: string };
type Settings = Pick<
    Installation,
    "enabled" | "all_users" | "user_ids" | "api_url"
>;

export function extensionPermissions(access: Access) {
    return {
        install: allowed(access, 190),
        manage: allowed(access, 191),
        secrets: allowed(access, 192),
        remove: allowed(access, 193),
        host: allowed(access, 194),
        directory: allowed(access, 40),
    };
}

export type Permissions = ReturnType<typeof extensionPermissions>;

export function audience(item: Installation) {
    if (item.all_users) return "All signed-in users";
    const count = item.user_ids.length;
    if (!count) return "No users selected";
    return count === 1 ? "1 selected user" : count + " selected users";
}

export function upload(
    file: File,
    item?: Pick<Installation, "id" | "revision">,
) {
    return item
        ? writeRevision<Saved>(
              "/extensions/" + item.id,
              "PUT",
              item.revision,
              file,
          )
        : api<Saved>("/extensions", "POST", file);
}

// An edit only changes its own fields. The API rejects the entire write if
// another admin has changed this revision since the dialog was opened.
export function configure(item: Installation, changes: Partial<Settings>) {
    return writeRevision<Saved>(
        "/extensions/" + item.id + "/settings",
        "PUT",
        item.revision,
        {
            enabled: item.enabled,
            all_users: item.all_users,
            user_ids: item.user_ids,
            ...changes,
        },
    );
}

export function rotateSecret(item: Installation) {
    return writeRevision<Saved & { secret: string }>(
        "/extensions/" + item.id + "/secret",
        "POST",
        item.revision,
    );
}

export function uninstall(item: Installation) {
    return writeRevision<null>(
        "/extensions/" + item.id,
        "DELETE",
        item.revision,
    );
}

export function updateHost(host: Hosting, origin: string | null) {
    return writeRevision<Hosting>("/extensions/host", "PUT", host.revision, {
        origin,
    });
}
