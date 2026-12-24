import {
    Choices,
    Integer,
    Text,
    Toggle,
} from "@/components/package-editor/fields";
import { freeScriptPath, menuScripts, type Manifest } from "./package";
import { Environment, type FormProps } from "./environment";
import { TextFile, assign, type FilesProps } from "./files";

export function Installer({
    model,
    change,
    disabledSections,
    files,
    commit,
}: FormProps & FilesProps) {
    const install = model.installation;
    const script = files.find((file) => file.path === install?.script);
    const menuPaths = new Set(menuScripts(model));
    const scripts = files.filter(
        (file) => file.path.startsWith("Scripts/") && !menuPaths.has(file.path),
    );
    const assets = install?.assets ?? [];
    const paths = new Set(files.map((file) => file.path));
    const assetOptions = Array.from(new Set([...paths, ...assets])).filter(
        (path) => !menuPaths.has(path) || assets.includes(path),
    );
    function set(patch: Partial<NonNullable<Manifest["installation"]>>) {
        if (install) change({ installation: { ...install, ...patch } });
    }
    function enable(on: boolean) {
        if (!on) return change({ installation: undefined });
        if (disabledSections.installation)
            return change({ installation: disabledSections.installation });
        const path =
            scripts[0]?.path ?? freeScriptPath(files, "Scripts/install");
        const next = scripts.length
            ? files
            : [...files, { path, data: new Blob(["#!/bin/sh\nset -eu\n\n"]) }];
        commit(next, {
            installation: { script: path, shell: "/bin/sh", timeout: 600n },
        });
    }
    return (
        <>
            <div className="pe-section">
                <Toggle
                    label="Run an installation script"
                    value={!!install}
                    set={enable}
                />
                <p className="muted">
                    The installer runs as root inside the guest during setup.
                    Editing and checking this package never runs the script.
                </p>
                {install && (
                    <>
                        <Choices
                            label="Script"
                            value={script?.path ?? ""}
                            options={[
                                ...(script
                                    ? []
                                    : [["", "Choose a file under Scripts/"]]),
                                ...scripts.map((file) => [
                                    file.path,
                                    file.path,
                                ]),
                            ]}
                            set={(path) =>
                                set({
                                    script: path,
                                    assets: assets.filter(
                                        (asset) => asset !== path,
                                    ),
                                })
                            }
                        />
                        <div className="pe-grid">
                            <Text
                                label="Shell"
                                value={install.shell}
                                hint="/bin/sh"
                                set={(v) => set({ shell: v || undefined })}
                            />
                            <Integer
                                label="Timeout · seconds"
                                value={install.timeout}
                                hint="600"
                                set={(timeout) => set({ timeout })}
                            />
                        </div>
                        {script ? (
                            <TextFile
                                key={script.path}
                                entry={script}
                                save={(data) =>
                                    commit(assign(files, script.path, data))
                                }
                            />
                        ) : (
                            <small>
                                Add a script under Scripts/ in Files, then
                                select it here.
                            </small>
                        )}
                    </>
                )}
            </div>
            {install && (
                <>
                    <section className="pe-section">
                        <h3>Installation assets</h3>
                        <small>
                            Add files in Files, then choose which ones to
                            deliver to the installer.
                        </small>
                        {assetOptions
                            .filter(
                                (path) =>
                                    path !== script?.path ||
                                    assets.includes(path),
                            )
                            .map((path) => (
                                <Toggle
                                    key={path}
                                    label={
                                        paths.has(path)
                                            ? path
                                            : path + " (missing)"
                                    }
                                    value={assets.includes(path)}
                                    set={(on) =>
                                        set({
                                            assets: on
                                                ? [...assets, path]
                                                : assets.filter(
                                                      (item) => item !== path,
                                                  ),
                                        })
                                    }
                                />
                            ))}
                    </section>
                    <Environment
                        values={install.environment}
                        set={(environment) => set({ environment })}
                    />
                </>
            )}
        </>
    );
}
