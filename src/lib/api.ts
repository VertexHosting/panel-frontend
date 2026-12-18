export class ApiError extends Error {
    constructor(
        public status: number,
        message: string,
    ) {
        super(message);
    }
}
export async function api<T>(
    path: string,
    method = "GET",
    body?: unknown,
): Promise<T> {
    const response = await request(path, method, body);
    return readEnvelope<T>(response, path);
}

export async function buildPackage(
    body: FormData,
    library: "blueprints" | "themes" = "blueprints",
) {
    const path = "/" + library + "/editor/build";
    const response = await request(path, "POST", body);
    if (!response.ok) return readEnvelope<never>(response, path);
    return response.blob();
}

async function request(path: string, method: string, body?: unknown) {
    const multipart = body instanceof FormData;
    return fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:22016"}/v1${path}`,
        {
            method,
            credentials: "include",
            cache: "no-store",
            signal: AbortSignal.timeout(
                path.includes("/menus/") &&
                    (path.endsWith("/execute") || path.endsWith("/values"))
                    ? 660000
                    : path.endsWith("/restart")
                      ? 610000
                      : multipart || path.includes("/instances")
                        ? 310000
                        : 20000,
            ),
            headers: {
                "X-VPanel-Client": "web",
                ...(body !== undefined && !multipart
                    ? { "Content-Type": "application/json" }
                    : {}),
            },
            body: multipart
                ? body
                : body === undefined
                  ? undefined
                  : JSON.stringify(body),
        },
    ).catch((error: unknown) => {
        throw new Error(
            error instanceof DOMException && error.name === "TimeoutError"
                ? path.includes("/instances")
                    ? "Request timed out. Refresh the instance before retrying."
                    : "The request timed out. Please try again."
                : "Cannot reach the panel. Check your connection and try again.",
        );
    });
}

async function readEnvelope<T>(response: Response, path: string): Promise<T> {
    const envelope = await response.json().catch(() => {
        throw new ApiError(
            response.status,
            "The panel returned an unexpected response. Please try again.",
        );
    });
    if (response.status === 401 && !path.startsWith("/auth/"))
        window.dispatchEvent(new Event("vertex-session-expired"));
    if (!response.ok)
        throw new ApiError(
            response.status,
            envelope.data?.message ?? "Request failed",
        );
    return envelope.data as T;
}
export function displayName(name: string | null | undefined, username: string) {
    return name?.trim() || "@" + username;
}

export type User = {
    id: string;
    name: string;
    username: string;
    email: string;
};
export type Session = {
    id: string;
    current: boolean;
    created_from_ip: string | null;
    created_from_user_agent: string | null;
    last_used_at: string;
};
export type VNode = {
    id: string;
    label: string;
    endpoint: string;
    maintenance_mode: boolean;
};
