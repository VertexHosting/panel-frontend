import { parse, stringify } from "smol-toml";
import { byteLimit, byteLimits } from "@/lib/sizes";
import { api, buildPackage } from "@/lib/api";
import type { Entry } from "@/components/package-editor/entry";
import { kinds, type Kind } from "@/features/instances/menus/types";

export type Variable = {
    name: string;
    type: "string" | "boolean" | "integer";
    description?: string;
    editable?: boolean;
    default?: string | boolean | bigint;
    min?: bigint;
    max?: bigint;
    choices?: (string | boolean | bigint)[];
};
export type Port = { name: string; port?: bigint; protocol: string };
export type BlueprintItem = {
    type: Kind;
    name?: string;
    description?: string;
    script?: string;
    timeout_seconds?: bigint;
    options?: { min?: bigint; max?: bigint; step?: bigint; choices?: string[] };
    accent_color?: string;
    confirm?: boolean;
    confirmation_msg?: string;
    destructive?: boolean;
};
export type BlueprintMenu = {
    scope: "application" | "instance";
    application?: string;
    name: string;
    description?: string;
    items?: BlueprintItem[];
};

export type BlueprintApplication = {
    name: string;
    executable: string;
    arguments?: string[];
    working_directory: string;
    user?: string;
    group?: string;
    stop_command?: string;
    start_automatically?: boolean;
    environment?: Record<string, string>;
};

export type NamedApplication = BlueprintApplication & {
    key: string;
    depends_on?: string[];
};

export const maxApplications = 32;
export const validAppKey = /^[a-z][a-z0-9_-]{0,47}$/;

export function managedApplications(model: Manifest): NamedApplication[] {
    if (model.application) return [{ ...model.application, key: "main" }];
    return model.applications ?? [];
}

export type Manifest = {
    menus?: BlueprintMenu[];
    blueprint: {
        format: bigint;
        identifier: string;
        version: string;
        name: string;
        description?: string;
        author?: string;
        icon?: string;
        readme?: string;
    };
    environment?: {
        image: string;
        architecture?: string;
        instance_type?: string;
    };
    requirements?: {
        vcpus?: bigint;
        storage_mib?: bigint;
        memory_mib?: bigint;
    };
    application?: BlueprintApplication;
    applications?: NamedApplication[];
    installation?: {
        script: string;
        shell?: string;
        timeout?: bigint;
        assets?: string[];
        environment?: Record<string, string>;
    };
    network?: { ports?: Port[] };
    variables?: Record<string, Variable>;
};

export type Draft = { filename: string; manifest: string; files: Entry[] };
export type Opened = {
    filename: string;
    sha256: string | null;
    manifest: string;
    files: Record<string, string>;
};
export const appDefaults = {
    name: "app",
    executable: "",
    working_directory: "/srv/app",
};
export const starter: Draft = {
    filename: "application.vbp",
    manifest: stringify({
        blueprint: { format: 1n, name: "", identifier: "", version: "1.0.0" },
        application: appDefaults,
    }),
    files: [],
};
export const manifestPath = "Blueprint.toml";

export function unpack(doc: Opened): Draft {
    return {
        filename: doc.filename,
        manifest: doc.manifest,
        files: Object.entries(doc.files).map(([path, value]) => {
            const decoded = atob(value);
            const bytes = new Uint8Array(decoded.length);
            for (let i = 0; i < decoded.length; i++)
                bytes[i] = decoded.charCodeAt(i);
            return { path, data: new Blob([bytes]) };
        }),
    };
}

export async function openPackage(file: File) {
    if (
        !/\.vbp$/i.test(file.name) ||
        !file.size ||
        file.size > byteLimits.blueprintUpload
    )
        throw new Error(
            `Choose a non-empty .vbp file up to ${byteLimit(byteLimits.blueprintUpload)}.`,
        );
    const body = new FormData();
    body.set("blueprint", file);
    return unpack(await api<Opened>("/blueprints/editor/open", "POST", body));
}

export function readManifest(source: string): Manifest {
    if (new Blob([source]).size > byteLimits.blueprintManifest)
        throw new Error(
            `Blueprint.toml exceeds ${byteLimit(byteLimits.blueprintManifest)}.`,
        );
    const data = parse(source, {
        integersAsBigInt: true,
        maxDepth: 32,
    }) as unknown as Manifest;
    const table = (value: unknown) =>
        !!value && typeof value === "object" && !Array.isArray(value);
    if (!table(data.blueprint))
        throw new Error("Add a [blueprint] table to the manifest.");
    const tables = [
        data.application,
        data.installation,
        data.network,
        data.environment,
        data.requirements,
        data.variables,
        data.application?.environment,
        data.installation?.environment,
    ];
    const arrays = [
        data.applications,
        data.application?.arguments,
        data.installation?.assets,
        data.network?.ports,
        data.menus,
    ];
    if (
        tables.some((item) => item !== undefined && !table(item)) ||
        arrays.some((item) => item !== undefined && !Array.isArray(item)) ||
        [
            data.blueprint.name,
            data.blueprint.identifier,
            data.blueprint.version,
            data.blueprint.description,
            data.blueprint.icon,
            data.blueprint.readme,
            data.installation?.script,
            data.application?.name,
            data.application?.user,
            data.application?.executable,
            data.application?.working_directory,
        ].some((field) => field !== undefined && typeof field !== "string") ||
        (data.application?.start_automatically !== undefined &&
            typeof data.application.start_automatically !== "boolean") ||
        (data.application &&
            "depends_on" in data.application &&
            !Array.isArray(data.application.depends_on)) ||
        data.network?.ports?.some((port) => !table(port)) ||
        data.installation?.assets?.some((value) => typeof value !== "string") ||
        data.application?.arguments?.some(
            (value) => typeof value !== "string",
        ) ||
        Object.values(data.variables ?? {}).some(
            (item) =>
                !table(item) ||
                (item.name !== undefined && typeof item.name !== "string") ||
                (item.description !== undefined &&
                    typeof item.description !== "string") ||
                (item.choices !== undefined && !Array.isArray(item.choices)),
        )
    ) {
        throw new Error(
            "Check the field types in Blueprint.toml before using the form.",
        );
    }
    if (data.application && data.applications)
        throw new Error("Use either [application] or [[applications]].");
    if ((data.applications?.length ?? 0) > maxApplications)
        throw new Error(
            "A blueprint supports up to " + maxApplications + " applications.",
        );
    const keys = new Set<string>();
    for (const app of data.applications ?? []) {
        if (
            !table(app) ||
            typeof app.key !== "string" ||
            !validAppKey.test(app.key) ||
            keys.has(app.key)
        )
            throw new Error(
                "Give each application a unique lowercase key in Blueprint.toml.",
            );
        keys.add(app.key);
        if (
            [app.arguments, app.depends_on].some(
                (list) =>
                    list !== undefined &&
                    (!Array.isArray(list) ||
                        list.some((item) => typeof item !== "string")),
            ) ||
            (app.environment !== undefined && !table(app.environment)) ||
            [
                app.name,
                app.working_directory,
                app.executable,
                app.user,
                app.group,
                app.stop_command,
            ].some(
                (field) => field !== undefined && typeof field !== "string",
            ) ||
            (app.start_automatically !== undefined &&
                typeof app.start_automatically !== "boolean")
        )
            throw new Error(
                "Check the fields for application " +
                    app.key +
                    " in Blueprint.toml.",
            );
    }
    for (const menu of data.menus ?? []) {
        if (
            !table(menu) ||
            typeof menu.name !== "string" ||
            (menu.application !== undefined &&
                typeof menu.application !== "string") ||
            (menu.scope !== "application" && menu.scope !== "instance") ||
            (menu.description !== undefined &&
                typeof menu.description !== "string") ||
            (menu.items !== undefined && !Array.isArray(menu.items))
        ) {
            throw new Error(
                "Check menu names, scopes and items in Blueprint.toml.",
            );
        }
        for (const item of menu.items ?? []) {
            if (
                !table(item) ||
                typeof item.type !== "string" ||
                !Object.hasOwn(kinds, item.type) ||
                [
                    item.name,
                    item.description,
                    item.script,
                    item.accent_color,
                    item.confirmation_msg,
                ].some(
                    (value) => value !== undefined && typeof value !== "string",
                ) ||
                [item.confirm, item.destructive].some(
                    (value) =>
                        value !== undefined && typeof value !== "boolean",
                ) ||
                (item.timeout_seconds !== undefined &&
                    typeof item.timeout_seconds !== "bigint") ||
                (item.options !== undefined && !table(item.options)) ||
                (item.type === "select" &&
                    item.options?.choices !== undefined &&
                    (!Array.isArray(item.options.choices) ||
                        item.options.choices.some(
                            (value) => typeof value !== "string",
                        ))) ||
                ((item.type === "input_int" || item.type === "slider") &&
                    [
                        item.options?.min,
                        item.options?.max,
                        item.options?.step,
                    ].some(
                        (value) =>
                            value !== undefined && typeof value !== "bigint",
                    ))
            ) {
                throw new Error(
                    "Check the items in “" + menu.name + "” in Blueprint.toml.",
                );
            }
        }
    }
    return data;
}

export function menuScripts(model?: Manifest) {
    return (model?.menus ?? []).flatMap((menu) =>
        (menu.items ?? []).flatMap((item) =>
            item.script ? [item.script] : [],
        ),
    );
}

export function freeScriptPath(files: Entry[], base: string) {
    const taken = new Set(files.map((file) => file.path.toLowerCase()));
    let name = base + ".sh";
    for (let i = 2; taken.has(name.toLowerCase()); i++)
        name = base + "-" + i + ".sh";
    return name;
}

export function writeManifest(data: Manifest) {
    return stringify(data, { numbersAsFloat: true });
}

export function checkFiles(files: Entry[]) {
    const seen = new Set([manifestPath.toLowerCase()]);
    let total = 0;
    for (const { path, data } of files) {
        const parts = path.split("/");
        if (
            path.length > 240 ||
            parts.length > 16 ||
            parts.some(
                (p) =>
                    !/^[a-zA-Z0-9_ -][a-zA-Z0-9_ .-]{0,99}$/.test(p) ||
                    /[. ]$/.test(p),
            )
        )
            throw new Error(
                "Use relative file paths with letters, numbers, spaces, dots, hyphens and underscores.",
            );
        if (seen.has(path.toLowerCase()))
            throw new Error("A file already exists at " + path);
        seen.add(path.toLowerCase());
        if (data.size > byteLimits.blueprintFile)
            throw new Error(
                `${path} exceeds ${byteLimit(byteLimits.blueprintFile)}.`,
            );
        total += data.size;
    }
    if (files.length >= 256 || total > byteLimits.blueprintUnpacked)
        throw new Error(
            `A package can contain up to 256 entries and ${byteLimit(byteLimits.blueprintUnpacked)} including the manifest.`,
        );
    return total;
}

export async function build(draft: Draft) {
    const filename = draft.filename.trim();
    if (
        !/^.+\.vbp$/i.test(filename) ||
        /[\\/]/.test(filename) ||
        new Blob([filename]).size > 255
    )
        throw new Error(
            "Enter a filename ending in .vbp without a folder path.",
        );
    const manifest = new Blob([draft.manifest]);
    if (manifest.size > byteLimits.blueprintManifest)
        throw new Error(
            `Blueprint.toml exceeds ${byteLimit(byteLimits.blueprintManifest)}.`,
        );
    if (checkFiles(draft.files) + manifest.size > byteLimits.blueprintUnpacked)
        throw new Error(
            `The uncompressed package exceeds ${byteLimit(byteLimits.blueprintUnpacked)}.`,
        );
    const form = new FormData();
    form.set(manifestPath, manifest, "manifest");
    for (const file of draft.files) form.set(file.path, file.data, "file");
    const archive = await buildPackage(form);
    return new File([archive], filename, { type: "application/octet-stream" });
}
