// The extension side of the v1 bridge. This file has no React or Next.js dependency.
export function mount(render) {
    const params = new URLSearchParams(location.hash.slice(1));
    const origin = params.get("parent");
    const nonce = params.get("nonce");
    if (!origin || !nonce || window.parent === window) {
        document.body.textContent = "Open this extension in vPanel.";
        return;
    }

    const { port1, port2 } = new MessageChannel();
    const navigate = (page) => port1.postMessage({ type: "navigate", page });
    let pending;
    function authorize() {
        if (pending) return Promise.reject(new Error("Already authorizing"));
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                pending = undefined;
                reject(new Error("Authorization timed out"));
            }, 25000);
            pending = (code) => {
                clearTimeout(timer);
                pending = undefined;
                if (code) resolve(code);
                else reject(new Error("Extension authorization failed"));
            };
            port1.postMessage({ type: "authorize" });
        });
    }
    const observer = new ResizeObserver(() => {
        port1.postMessage({
            type: "resize",
            height: document.body.getBoundingClientRect().height,
        });
    });
    port1.onmessage = async ({ data }) => {
        if (data?.type === "authorization") {
            pending?.(data.code);
            return;
        }
        if (data?.type === "width") {
            document.documentElement.style.maxWidth = data.width + "px";
            return;
        }
        if (data?.type !== "context") return;
        try {
            await render(data.context, { navigate, authorize });
            observer.observe(document.body);
            port1.postMessage({ type: "ready" });
        } catch (error) {
            console.error(error);
            port1.postMessage({ type: "error" });
        }
    };
    window.parent.postMessage(
        { type: "vpanel.connect", version: 1, nonce },
        origin,
        [port2],
    );
    window.addEventListener(
        "pagehide",
        () => {
            observer.disconnect();
            port1.close();
        },
        { once: true },
    );
}
