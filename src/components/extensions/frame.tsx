"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import { api } from "@/lib/api";
import { extensionHref, type Extension } from "@/lib/extensions";
import type { Instance } from "@/lib/instances";
import { usePanelConfig } from "@/lib/panel-config";
import { ErrorNotice } from "../common";
import "./extensions.css";

type Target = { slot: "instance.overview" } | { page: string };

export function ExtensionFrame({
    extension,
    entry,
    title,
    target,
    instance,
    onNavigate,
}: {
    extension: Extension;
    entry: string;
    title: string;
    target: Target;
    onNavigate?: (page: string) => void;
    instance?: Pick<Instance, "id" | "name">;
}) {
    const frame = useRef<HTMLIFrameElement>(null);
    const router = useRouter();
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState<"loading" | "ready" | "error">(
        "loading",
    );
    const { data, preview } = usePanelConfig();
    const appearance = preview?.appearance ?? data?.appearance ?? "desktop";
    const page = "page" in target ? target.page : null;
    const id = instance?.id;
    const name = instance?.name;

    const { id: slug, revision, origin, api_url } = extension;
    const navigate = useEffectEvent((next: unknown) => {
        if (
            typeof next === "string" &&
            extension.pages.some((p) => p.id === next)
        ) {
            if (onNavigate) return onNavigate(next);
            router.push(extensionHref(extension, next, id));
        }
    });

    useEffect(() => {
        const element = frame.current;
        if (!element) return;
        setState("loading");
        const route = `/me/extensions/${slug}`;
        const scope = { revision, instance_id: id };
        let disposed = false;
        let authorizing = false;
        async function start() {
            const base = origin
                ? origin + "/"
                : (
                      await api<{ base_url: string }>(
                          route + "/launch",
                          "POST",
                          scope,
                      )
                  ).base_url;
            if (disposed || !element) return;
            const url = new URL(entry, base);
            const panelApi = new URL(
                process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:22016",
                location.origin,
            );
            if (
                !url.href.startsWith(base) ||
                url.origin === location.origin ||
                url.origin === panelApi.origin
            ) {
                fail();
                return;
            }
            url.hash = new URLSearchParams({
                parent: location.origin,
                nonce,
            }).toString();
            element.src = url.href;
        }
        async function authorize() {
            if (disposed || authorizing || !port) return;
            authorizing = true;
            try {
                if (origin || !revision || !api_url)
                    throw new Error("Backend unavailable");
                const { code } = await api<{ code: string }>(
                    route + "/authorize",
                    "POST",
                    scope,
                );
                if (!disposed)
                    port.postMessage({ type: "authorization", code });
            } catch {
                if (!disposed)
                    port.postMessage({ type: "authorization", code: null });
            } finally {
                authorizing = false;
            }
        }

        // A sandboxed document has an opaque origin. Bind the handshake to this
        // particular window and load, then communicate only on its private port.
        const nonce = crypto.randomUUID();
        let port: MessagePort | undefined;
        // Some embedded browsers give cross-origin frames a larger viewport
        // than their visible bounds. Send the width the panel actually has.
        let width = 0;
        const size = new ResizeObserver(([box]) => {
            const next = Math.floor(box.contentRect.width);
            if (next > 0 && next !== width) {
                width = next;
                port?.postMessage({ type: "width", width });
            }
        });
        const timer = window.setTimeout(fail, api_url ? 45000 : 15000);
        function fail() {
            if (disposed) return;
            dispose();
            setState("error");
        }
        function dispose() {
            disposed = true;
            window.clearTimeout(timer);
            window.removeEventListener("message", connect);
            size.disconnect();
            port?.close();
        }
        function connect(event: MessageEvent) {
            if (
                event.source !== element?.contentWindow ||
                event.origin !== "null" ||
                event.data?.type !== "vpanel.connect" ||
                event.data.version !== 1 ||
                event.data.nonce !== nonce ||
                event.ports.length !== 1
            )
                return;
            window.removeEventListener("message", connect);
            port = event.ports[0];
            port.onmessageerror = fail;
            port.onmessage = ({ data }) => {
                switch (data?.type) {
                    case "ready":
                        window.clearTimeout(timer);
                        setState("ready");
                        break;
                    case "resize":
                        if (element && Number.isFinite(data.height)) {
                            const max = page ? 4096 : 600;
                            element.style.height =
                                Math.min(
                                    max,
                                    Math.max(48, Math.ceil(data.height)),
                                ) + "px";
                        }
                        break;
                    case "navigate":
                        navigate(data.page);
                        break;
                    case "authorize":
                        void authorize();
                        break;
                    case "error":
                        fail();
                }
            };
            if (element) size.observe(element);
            port.postMessage({
                type: "context",
                context: {
                    page,
                    slot: page ? null : "instance.overview",
                    instance: id ? { id, name } : null,
                    appearance,
                    apiUrl: api_url ?? null,
                },
            });
        }
        window.addEventListener("message", connect);
        void start().catch(fail);
        return dispose;
    }, [
        attempt,
        slug,
        revision,
        origin,
        api_url,
        entry,
        page,
        id,
        name,
        appearance,
    ]);

    if (state === "error") {
        return (
            <ErrorNotice
                message={`Couldn't load ${title}.`}
                retry={() => {
                    setState("loading");
                    setAttempt((value) => value + 1);
                }}
            />
        );
    }
    return (
        <div className="extension-frame" aria-busy={state === "loading"}>
            {state === "loading" && (
                <span role="status" className="muted">
                    Loading {title}…
                </span>
            )}
            <iframe
                ref={frame}
                title={title}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
            />
        </div>
    );
}
