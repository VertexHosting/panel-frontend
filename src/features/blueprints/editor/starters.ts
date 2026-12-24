import { GB, MIB } from "@/lib/sizes";
import { checkFiles, manifestPath, readManifest, type Draft } from "./package";

export function packageIdentity(name: string) {
    const slug =
        name
            .normalize("NFKD")
            .toLowerCase()
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .slice(0, 100)
            .replace(/^-|-$/g, "") || "application";
    return {
        identifier: "local." + (/^[a-z]/.test(slug) ? slug : "app-" + slug),
        filename: slug + ".vbp",
    };
}

function size(vcpus: bigint, memoryGB: number, diskGB: number) {
    return {
        vcpus,
        memory_mib: BigInt(Math.ceil((memoryGB * GB) / MIB)),
        storage_mib: BigInt(Math.ceil((diskGB * GB) / MIB)),
    };
}

export const sizes = {
    Small: size(1n, 1, 5),
    Medium: size(2n, 2, 10),
    Large: size(4n, 4, 20),
};

export type Preset = {
    id: string;
    name: string;
    detail: string;
    icon?: string;
    files: string[];
    upload?: string;
    instructions?: string;
    program?: boolean;
    arguments?: boolean;
    suggestPort?: boolean;
};

const root = "/blueprint-starters/";

async function readFile(path: string) {
    const response = await fetch(root + path, {
        signal: AbortSignal.timeout(15000),
        redirect: "error",
    });
    if (!response.ok) throw new Error("Couldn’t load " + path + ".");
    return response;
}

export async function readCatalog(path: string) {
    const data: Preset[] = await (await readFile(path)).json();
    if (
        !Array.isArray(data) ||
        !data.every(
            (item) =>
                item &&
                typeof item.id === "string" &&
                /^[a-z0-9-]+$/.test(item.id) &&
                typeof item.name === "string" &&
                typeof item.detail === "string" &&
                [item.icon, item.instructions, item.upload].every(
                    (value) => value === undefined || typeof value === "string",
                ) &&
                [item.arguments, item.program, item.suggestPort].every(
                    (value) =>
                        value === undefined || typeof value === "boolean",
                ) &&
                Array.isArray(item.files) &&
                item.files.every((path) => typeof path === "string"),
        )
    )
        throw new Error("Check the blueprint starter catalog.");
    return data;
}

export async function openPreset(preset: Preset): Promise<Draft> {
    // These are unfinished drafts. Some still need an executable or a path
    // before the API can build a complete .vbp.
    const paths = preset.files.map((path) => ({ path, data: new Blob() }));
    checkFiles(paths);
    const folder = preset.id + "/";
    const [manifest, ...assets] = await Promise.all(
        [manifestPath, ...preset.files].map(async (path) =>
            (await readFile(folder + path)).blob(),
        ),
    );
    const files = preset.files.map((path, i) => ({ path, data: assets[i] }));
    checkFiles(files);
    const text = await manifest.text();
    const model = readManifest(text);
    if (
        !model.blueprint.name ||
        (preset.upload && !model.installation?.assets?.includes(preset.upload))
    )
        throw new Error(
            "Check the name and installation assets in " +
                preset.id +
                "/Blueprint.toml.",
        );
    const { filename } = packageIdentity(model.blueprint.name);
    return { filename, manifest: text, files };
}
