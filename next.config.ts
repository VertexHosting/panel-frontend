import type { NextConfig } from "next";
// Theme styles and their assets may only come from the panel or its API.
const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:22016";
const sources = api.startsWith("http")
    ? "'self' " + new URL(api).origin
    : "'self'";
const policy = [
    "base-uri 'self'",
    "object-src 'none'",
    "style-src " + sources + " 'unsafe-inline'",
    "img-src " + sources + " data: blob:",
    "font-src " + sources + " data: blob:",
    "media-src " + sources + " blob:",
].join("; ");

const config: NextConfig = {
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [{ key: "Content-Security-Policy", value: policy }],
            },
        ];
    },
    output: process.env.VPANEL_STANDALONE === "1" ? "standalone" : undefined,
    turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } } },
    distDir: process.env.VPANEL_REVIEW === "1" ? ".next-review" : ".next",
};
export default config;
