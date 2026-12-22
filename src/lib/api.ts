export class ApiError extends Error {
    constructor(
        public status: number,
        message: string,
        public reason?: string,
    ) {
        super(message);
    }
}
export async function api<T>(
    path: string,
    method = "GET",
    body?: unknown,
    query?: Record<string, string | number | boolean>,
): Promise<T> {
    if (query) {
        const [route, existing] = path.split("?", 2);
        const params = new URLSearchParams(existing);
        for (const [key, value] of Object.entries(query)) {
            params.set(key, String(value));
        }
        path = params.size ? `${route}?${params}` : route;
    }
    const response = await request(path, method, body);
    return readEnvelope<T>(response, path);
}

export async function buildPackage(
    body: FormData,
    library: "blueprints" | "themes" | "extensions" = "blueprints",
) {
    const path = "/" + library + "/editor/build";
    const response = await request(path, "POST", body);
    if (!response.ok) return readEnvelope<never>(response, path);
    return response.blob();
}

export async function writeRevision<T>(
    path: string,
    method: "POST" | "PUT" | "DELETE",
    revision: string,
    body?: unknown,
) {
    return readEnvelope<T>(await request(path, method, body, revision), path);
}

export async function downloadPackage(path: string) {
    const response = await request(path, "GET");
    if (!response.ok) return readEnvelope<never>(response, path);
    return response.blob();
}

async function request(
    path: string,
    method: string,
    body?: unknown,
    revision?: string,
) {
    const binary = body instanceof Blob;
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
                      : multipart || binary || path.includes("/instances")
                        ? 310000
                        : 20000,
            ),
            headers: {
                "X-VPanel-Client": "web",
                ...(revision ? { "If-Match": `"${revision}"` } : {}),
                ...(body !== undefined && !multipart
                    ? {
                          "Content-Type": binary
                              ? "application/octet-stream"
                              : "application/json",
                      }
                    : {}),
            },
            body:
                multipart || binary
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
            envelope.data?.reason,
        );
    return envelope.data as T;
}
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
};
export type Session = {
    id: string;
    current: boolean;
    created_from_ip: string | null;
    created_from_user_agent: string | null;
    last_used_at: string;
};
export type DeploymentPolicy = {
    accepts_deployments: boolean;
    location_accepts_deployments: boolean;
    maintenance_mode: boolean;
};

export function deploymentPause(node: DeploymentPolicy) {
    if (node.maintenance_mode) return "Maintenance";
    if (node.location_accepts_deployments === false) return "Location paused";
    if (node.accepts_deployments === false) return "Deployments paused";
    return null;
}

export type VNode = DeploymentPolicy & {
    id: string;
    label: string;
    endpoint: string;
};
