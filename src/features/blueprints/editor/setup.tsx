import { useRef, useState } from "react";
import { FileCode2, Upload } from "lucide-react";
import { bytes, byteLimit, MIB } from "@/lib/sizes";
import { Button } from "@/components/ui/button";
import {
    Choices,
    Integer,
    Text,
    Toggle,
} from "@/components/package-editor/fields";
import type { Section } from "./blueprint-editor";
import type { FormProps } from "./environment";
import type { FilesProps } from "./files";
import {
    checkFiles,
    managedApplications,
    type Manifest,
    type Variable,
} from "./package";
import { sizes, type Preset } from "./starters";

type SetupProps = Pick<FormProps, "model" | "change"> &
    FilesProps & {
        preset?: Preset;
        showSection: (section: Section) => void;
    };

export function describeSize(limits: Manifest["requirements"]) {
    if (!limits) return "";
    const { vcpus, memory_mib, storage_mib } = limits;
    return [
        vcpus != null && vcpus + (vcpus === 1n ? " CPU" : " CPUs"),
        memory_mib != null && bytes(Number(memory_mib) * MIB) + " RAM",
        storage_mib != null && bytes(Number(storage_mib) * MIB) + " disk",
    ]
        .filter(Boolean)
        .join(" · ");
}

// vNode limits each install asset to 4 MiB even though larger package files are allowed.
const assetLimit = 4 * MIB;

export function setupIssue(
    model: Manifest,
    files: FilesProps["files"],
    preset?: Preset,
) {
    for (const path of model.installation?.assets ?? []) {
        const entry = files.find((file) => file.path === path);
        if (!entry)
            return preset?.upload === path
                ? "Choose a file to continue."
                : "Missing installation file · " + path;
        if (entry.data.size > assetLimit)
            return (
                path +
                " exceeds the " +
                byteLimit(assetLimit) +
                " installation limit."
            );
    }
    for (const entry of model.network?.ports ?? []) {
        if (entry.port == null || entry.port < 1n || entry.port > 65535n)
            return "Use a port between 1 and 65535.";
    }
    const app = model.application;
    if (preset?.program && app) {
        if (!app.executable?.startsWith("/") || !app.executable.slice(1).trim())
            return "Enter the full path to a program on the instance.";
        if (!app.working_directory?.startsWith("/"))
            return "The starting folder needs a full path beginning with /.";
        if (
            !app.user ||
            app.user === "root" ||
            !/^[a-zA-Z_][a-zA-Z0-9_-]{0,31}$/.test(app.user)
        )
            return "Choose an existing non-root account on the instance.";
    }
}

function StarterFile({ path, files, commit }: FilesProps & { path: string }) {
    const input = useRef<HTMLInputElement>(null);
    const [error, setError] = useState("");
    const entry = files.find((f) => f.path === path);
    const filename = path.slice(path.lastIndexOf("/") + 1);
    const ext = filename.includes(".")
        ? filename.slice(filename.lastIndexOf("."))
        : "";

    function replace(file: File) {
        try {
            if (!file.size) throw new Error("Choose a file that isn’t empty.");
            if (!file.name.toLowerCase().endsWith(ext))
                throw new Error("Choose a " + ext + " file.");
            if (file.size > assetLimit)
                throw new Error(
                    "This file exceeds " +
                        byteLimit(assetLimit) +
                        ". Use an installed program or a custom installer for larger files.",
                );
            const next = entry
                ? files.map((f) => (f === entry ? { path, data: file } : f))
                : [...files, { path, data: file }];
            checkFiles(next);
            commit(next);
            setError("");
        } catch (e) {
            setError((e as Error).message);
        }
    }

    return (
        <div>
            <div className="pe-bar">
                <div className="pb-file">
                    <FileCode2 size={19} />
                    <div>
                        <strong>
                            {entry
                                ? entry.data instanceof File
                                    ? entry.data.name
                                    : filename
                                : ext
                                  ? "Choose a " + ext + " file"
                                  : "Choose a Linux executable"}
                        </strong>
                        <small>
                            {entry
                                ? bytes(entry.data.size) +
                                  " · Installs as " +
                                  filename
                                : "Up to " + byteLimit(assetLimit)}
                        </small>
                    </div>
                </div>
                <input
                    ref={input}
                    hidden
                    type="file"
                    accept={ext || undefined}
                    aria-label={"Choose " + filename}
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) replace(file);
                    }}
                />
                <Button
                    className="secondary"
                    onClick={() => input.current?.click()}
                >
                    <Upload /> {entry ? "Replace file" : "Choose file"}
                </Button>
            </div>
            {error && <small role="alert">{error}</small>}
        </div>
    );
}

function LaunchSettings({ model, change, preset, files, commit }: SetupProps) {
    const app = model.application;
    if (!preset) return null;
    const path = preset.upload;
    if (
        path
            ? !model.installation?.assets?.includes(path)
            : !app || !preset.program
    )
        return null;
    return (
        <div className="pe-section">
            <div>
                <h2>{path ? "Application file" : "Installed program"}</h2>
                <p className="muted">{preset.instructions}</p>
            </div>
            {path && <StarterFile files={files} commit={commit} path={path} />}
            {preset.program && app && (
                <div className="pe-grid">
                    <Text
                        label="Program path"
                        hint="/usr/bin/my-app"
                        value={app.executable}
                        set={(executable) =>
                            change({ application: { ...app, executable } })
                        }
                    />
                    <Text
                        label="Starting folder"
                        value={app.working_directory}
                        set={(working_directory) =>
                            change({
                                application: { ...app, working_directory },
                            })
                        }
                    />
                    <Text
                        label="Run as"
                        value={app.user}
                        set={(user) =>
                            change({ application: { ...app, user } })
                        }
                    />
                </div>
            )}
            {preset.arguments && app && (
                <details>
                    <summary>Startup arguments (optional)</summary>
                    <Text
                        label="One argument per line"
                        multi
                        hint={"--port\n8080"}
                        value={app.arguments?.join("\n")}
                        set={(value) =>
                            change({
                                application: {
                                    ...app,
                                    arguments: value ? value.split("\n") : [],
                                },
                            })
                        }
                    />
                </details>
            )}
        </div>
    );
}

function DefaultField({
    variable,
    set,
}: {
    variable: Variable;
    set: (value: Variable["default"]) => void;
}) {
    const { choices, type, default: value, name } = variable;
    if (choices?.length || type === "boolean") {
        const items = choices?.length ? choices : [true, false];
        const selected = items.findIndex((choice) => choice === value);
        const options = [
            ["-1", "Ask at installation"],
            ...items.map((choice, index) => [String(index), String(choice)]),
        ];
        return (
            <Choices
                label={name}
                value={String(selected)}
                options={options}
                set={(next) => set(items[Number(next)])}
            />
        );
    }
    if (type === "integer")
        return (
            <Integer
                label={name}
                value={value as bigint | undefined}
                hint="Ask at installation"
                set={set}
            />
        );
    return (
        <Text
            label={name}
            multi={String(value ?? "").includes("\n")}
            value={String(value ?? "")}
            hint="Ask at installation"
            set={(v) => set(v || undefined)}
        />
    );
}

function SuggestedPort({ model, change }: Pick<FormProps, "model" | "change">) {
    const current = model.network?.ports?.[0];
    const set = (port: typeof current) =>
        change({
            network: port ? { ...model.network, ports: [port] } : undefined,
        });
    return (
        <div className="pe-section">
            <Toggle
                label="Suggest a network port"
                value={!!current}
                set={(on) =>
                    set(
                        on
                            ? { name: "App", protocol: "tcp", port: 8080n }
                            : undefined,
                    )
                }
            />
            {current && (
                <>
                    <small>
                        Match the port your app listens on. You choose the
                        public address when creating an instance.
                    </small>
                    <div className="pe-grid">
                        <Integer
                            label="App port"
                            value={current.port}
                            set={(port) => set({ ...current, port })}
                        />
                        <Choices
                            label="Protocol"
                            value={current.protocol}
                            options={[
                                ["tcp", "TCP"],
                                ["udp", "UDP"],
                            ]}
                            set={(protocol) => set({ ...current, protocol })}
                        />
                    </div>
                </>
            )}
        </div>
    );
}

export function Setup(props: SetupProps) {
    const { model, change, showSection } = props;
    const apps = managedApplications(model);
    const linked = new Set<string>();
    for (const app of apps) {
        for (const key of app.depends_on ?? []) {
            linked.add(key);
            linked.add(app.key);
        }
    }
    const current = model.requirements;
    const choices = Object.entries(sizes);
    function selected(size: typeof sizes.Small) {
        return (
            size.vcpus === current?.vcpus &&
            size.memory_mib === current.memory_mib &&
            size.storage_mib === current.storage_mib
        );
    }
    const ports = model.network?.ports ?? [];
    const defaults = Object.entries(model.variables ?? {}).filter(
        ([, v]) => v.editable !== false,
    );

    function setStart(index: number, start_automatically: boolean) {
        if (model.application) {
            change({
                application: { ...model.application, start_automatically },
            });
        } else {
            change({
                applications: apps.map((app, i) =>
                    i === index ? { ...app, start_automatically } : app,
                ),
            });
        }
    }

    return (
        <>
            <LaunchSettings {...props} />
            <div className="pe-section">
                <div>
                    <h2>Suggested size</h2>
                    <p className="muted">
                        You can change these limits when creating an instance.
                    </p>
                </div>
                <div className="pb-options">
                    {choices.map(([name, size]) => (
                        <button
                            className="pb-choice"
                            type="button"
                            key={name}
                            aria-pressed={selected(size)}
                            onClick={() => change({ requirements: size })}
                        >
                            <strong>{name}</strong>
                            <small>{describeSize(size)}</small>
                        </button>
                    ))}
                </div>
                {!choices.some(([, size]) => selected(size)) && (
                    <small>
                        Current suggestion · {describeSize(current) || "None"}
                    </small>
                )}
            </div>
            {!!apps.length && (
                <div className="pe-section">
                    <h2>Start automatically after installation</h2>
                    {!!linked.size && (
                        <small>
                            Apps linked by startup order need to stay enabled.{" "}
                            <button
                                className="text-button"
                                type="button"
                                onClick={() => showSection("Applications")}
                            >
                                Edit startup order
                            </button>
                        </small>
                    )}
                    {apps.map((app, index) => (
                        <Toggle
                            key={app.key}
                            label={app.name || app.key}
                            disabled={
                                app.start_automatically && linked.has(app.key)
                            }
                            value={app.start_automatically}
                            set={(value) => setStart(index, value)}
                        />
                    ))}
                </div>
            )}
            {props.preset?.suggestPort && ports.length <= 1 && (
                <SuggestedPort model={model} change={change} />
            )}
            {!!defaults.length && (
                <div className="pe-section">
                    <div>
                        <h2>Installation defaults</h2>
                        <p className="muted">
                            These values are saved in the blueprint. Leave
                            passwords and keys out.
                        </p>
                    </div>
                    {defaults.map(([key, v]) => (
                        <div key={key}>
                            <DefaultField
                                variable={v}
                                set={(value) =>
                                    change({
                                        variables: {
                                            ...model.variables,
                                            [key]: { ...v, default: value },
                                        },
                                    })
                                }
                            />
                            {v.description && <small>{v.description}</small>}
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
