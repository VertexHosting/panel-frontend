"use client";

import { useAuth } from "@/features/auth/session";
import { Sessions } from "@/features/auth/sessions";

export default function SessionsPage() {
    const { signOut } = useAuth();
    return <Sessions onSignedOut={signOut} />;
}
