import type { Appearance } from "@/features/config/panel-config";

export function displayName(name: string | null | undefined, username: string) {
    return name?.trim() || "@" + username;
}

export type UserIdentity = {
    name: string;
    username: string;
    profile_picture_url?: string | null;
    use_gravatar?: boolean;
};

export type User = UserIdentity & {
    id: string;
    email: string;
    appearance?: Appearance | null;
    theme_id?: string | null;
};

export type Session = {
    id: string;
    current: boolean;
    created_from_ip: string | null;
    created_from_user_agent: string | null;
    last_used_at: string;
};
