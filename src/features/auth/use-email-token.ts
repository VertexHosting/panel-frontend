"use client";

import { useEffect, useRef, useState } from "react";

// null while opening the link, then an empty string if the token was missing.
export function useEmailToken() {
    const [token, setToken] = useState<string | null>(null);
    const read = useRef(false);
    useEffect(() => {
        // React may run the effect twice in development. Read before scrubbing the URL.
        if (read.current) return;
        read.current = true;
        const value =
            new URLSearchParams(location.hash.slice(1)).get("token") ??
            new URLSearchParams(location.search).get("token");
        setToken(value ?? "");
        if (value) {
            const url = new URL(location.href);
            url.searchParams.delete("token");
            url.hash = "";
            history.replaceState(null, "", url.pathname + url.search);
        }
    }, []);
    return token;
}
