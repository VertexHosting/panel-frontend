import type { NextConfig } from "next";
const config: NextConfig = {
    output: process.env.VPANEL_STANDALONE === "1" ? "standalone" : undefined,
    turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } } },
    distDir: process.env.VPANEL_REVIEW === "1" ? ".next-review" : ".next",
};
export default config;
