import type { NextConfig } from "next";
const config: NextConfig = {
    turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } } },
    distDir: process.env.VPANEL_REVIEW === "1" ? ".next-review" : ".next",
};
export default config;
