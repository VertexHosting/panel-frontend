import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { zipSync } from "fflate";
import { readPackage } from "./extension-package.mjs";

const { manifest, files } = readPackage(
    process.argv[2] ?? "examples/extensions/billing",
);
const bytes = zipSync(files);
if (bytes.length > 10_000_000)
    throw new Error("Compressed extension exceeds 10 MB");
const directory = "target/extensions";
mkdirSync(directory, { recursive: true });
const path = join(directory, `${manifest.id}-${manifest.version}.vpx`);
writeFileSync(path, bytes);
console.log(`Packed ${Object.keys(files).length} files into ${path}`);
