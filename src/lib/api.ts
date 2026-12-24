export const apiOrigin =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:22016";
export const apiBase = apiOrigin + "/v1";

export class ApiError extends Error {
    constructor(
        public status: number,
        message: string,
        public reason?: string,
    ) {
        super(message);
    }
}

type Query = Record<string, string | number | boolean>;

export async function api<T>(
    path: string,
    method = "GET",
    body?: unknown,
    query?: Query,
): Promise<T> {
    if (query) path = withQuery(path, query);
    const response = await request(path, method, body);
    return readEnvelope<T>(response, path);
}

export async function writeRevision<T>(
    path: string,
    method: "POST" | "PUT" | "DELETE",
    revision: string,
    body?: unknown,
) {
    const response = await request(path, method, body, revision);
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

export async function downloadPackage(path: string) {
    const response = await request(path, "GET");
    if (!response.ok) return readEnvelope<never>(response, path);
    return response.blob();
}

function withQuery(path: string, query: Query) {
    const [route, existing] = path.split("?", 2);
    const params = new URLSearchParams(existing);
    for (const [key, value] of Object.entries(query)) {
        params.set(key, String(value));
    }
    return params.size ? `${route}?${params}` : route;
}

function requestTimeoutMs(path: string, upload: boolean) {
    // Menu scripts and restarts can take longer than other instance actions.
    const menuAction = path.endsWith("/execute") || path.endsWith("/values");
    if (path.includes("/menus/") && menuAction) return 660_000;
    if (path.endsWith("/restart")) return 610_000;
    if (upload || path.includes("/instances")) return 310_000;
    return 20_000;
}

async function request(
    path: string,
    method: string,
    body?: unknown,
    revision?: string,
) {
    const headers: Record<string, string> = { "X-VPanel-Client": "web" };
    if (revision) headers["If-Match"] = `"${revision}"`;

    const multipart = body instanceof FormData;
    const binary = body instanceof Blob;
    let payload: BodyInit | undefined;
    if (multipart) {
        // The browser supplies the multipart boundary.
        payload = body;
    } else if (binary) {
        headers["Content-Type"] = "application/octet-stream";
        payload = body;
    } else if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        payload = JSON.stringify(body);
    }

    const signal = AbortSignal.timeout(
        requestTimeoutMs(path, multipart || binary),
    );
    try {
        return await fetch(apiBase + path, {
            method,
            credentials: "include",
            cache: "no-store",
            signal,
            headers,
            body: payload,
        });
    } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
            if (path.includes("/instances"))
                throw new Error(
                    "Request timed out. Refresh the instance before retrying.",
                );
            throw new Error("The request timed out. Please try again.");
        }
        throw new Error(
            "Cannot reach the panel. Check your connection and try again.",
        );
    }
}

async function readEnvelope<T>(response: Response, path: string): Promise<T> {
    let envelope;
    try {
        envelope = await response.json();
    } catch {
        throw new ApiError(
            response.status,
            "The panel returned an unexpected response. Please try again.",
        );
    }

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

export function apiUrl(path: string) {
    return new URL(apiBase + path, window.location.href);
}
