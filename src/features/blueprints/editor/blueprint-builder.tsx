import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    ChevronRight,
    CircleCheck,
    Globe,
    Hexagon,
    Binary,
    Coffee,
    Code2,
    Library,
    Box,
    SquareTerminal,
} from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/package-editor/fields";
import { useAuth } from "@/features/auth/session";
import { BlueprintLibrary } from "@/features/blueprints/blueprint-library";
import type { Section } from "./blueprint-editor";
import type { FormProps } from "./environment";
import {
    managedApplications,
    starter,
    type Draft,
    type Manifest,
} from "./package";
import { packageIdentity, readCatalog, type Preset } from "./starters";
import { Setup, describeSize, setupIssue } from "./setup";

const steps = ["Basics", "Setup", "Review"] as const;
export type Step = (typeof steps)[number];
export type Template = { preset: Preset; initial: Draft };

const icons: Record<string, typeof Box> = {
    binary: Binary,
    web: Globe,
    archive: Coffee,
    terminal: SquareTerminal,
    python: Code2,
    node: Hexagon,
};

type BuilderProps = Pick<FormProps, "model" | "change"> & {
    draft: Draft;
    commit: (
        files: Draft["files"],
        patch?: Partial<Manifest>,
        filename?: string,
    ) => void;
    template?: Template;
    chooseTemplate: (preset: Preset) => Promise<void>;
    showSection: (section: Section) => void;
    step: Step;
    setStep: (step: Step) => void;
    busy: boolean;
    children: ReactNode;
};

function Basics({
    model,
    change,
    draft,
    template,
    chooseTemplate,
    commit,
}: BuilderProps) {
    const [pending, setPending] = useState<Preset>();
    const [browse, setBrowse] = useState(false);
    const router = useRouter();
    const { access } = useAuth();
    const info = model.blueprint;
    const fresh = draft === starter;
    const choose = fresh || !!template;
    const catalog = useApiData(choose ? "catalog.json" : null, readCatalog);
    const issue = basicsIssue(info);

    function rename(name: string) {
        const blueprint = { ...info, name };
        if (!template) return change({ blueprint });

        // Follow the name only while each field still has its generated value.
        const previous = packageIdentity(String(info.name ?? ""));
        const next = packageIdentity(name);
        if (info.identifier === previous.identifier)
            blueprint.identifier = next.identifier;
        const patch: Partial<Manifest> = { blueprint };
        if (model.application && model.application.name === info.name) {
            patch.application = { ...model.application, name };
        }
        commit(
            draft.files,
            patch,
            draft.filename === previous.filename
                ? next.filename
                : draft.filename,
        );
    }

    return (
        <div className="pe-section">
            <div>
                <h2>
                    {choose ? "What are you building?" : "Blueprint details"}
                </h2>
                <p className="muted">
                    {choose
                        ? "Pick a starting point. You can customize it in the next step."
                        : "Edit the details people see when they choose this blueprint."}
                </p>
            </div>
            {choose && (
                <>
                    {catalog.error && (
                        <ErrorNotice
                            message={catalog.error}
                            retry={catalog.refresh}
                        />
                    )}
                    {catalog.loading && (
                        <small role="status">Loading templates…</small>
                    )}
                    <div className="pb-options">
                        {catalog.data?.map((preset) => {
                            const { id, name, detail, icon } = preset;
                            const Icon =
                                icon && Object.hasOwn(icons, icon)
                                    ? icons[icon]
                                    : Box;
                            return (
                                <button
                                    type="button"
                                    className="pb-choice"
                                    key={id}
                                    aria-pressed={template?.preset.id === id}
                                    onClick={() => {
                                        if (template?.preset.id === id) return;
                                        if (
                                            template &&
                                            draft !== template.initial
                                        )
                                            setPending(preset);
                                        else void chooseTemplate(preset);
                                    }}
                                >
                                    <span className={"pb-icon pb-" + icon}>
                                        <Icon size={22} />
                                    </span>
                                    <strong>{name}</strong>
                                    <small>{detail}</small>
                                    {template?.preset.id === id && (
                                        <CircleCheck size={17} />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                    {fresh &&
                        hasPermission(access, Permission.BlueprintsView) &&
                        hasPermission(
                            access,
                            Permission.BlueprintsDownload,
                        ) && (
                            <div>
                                <Button
                                    type="button"
                                    className="text-button"
                                    aria-expanded={browse}
                                    onClick={() => setBrowse(!browse)}
                                >
                                    <Library size={15} />
                                    {browse
                                        ? "Hide library"
                                        : "Start from a saved blueprint"}
                                </Button>
                                {browse && (
                                    <BlueprintLibrary
                                        compact
                                        onSelect={(item) =>
                                            router.push(
                                                "/admin/blueprints/editor/" +
                                                    item.id,
                                            )
                                        }
                                    />
                                )}
                            </div>
                        )}
                </>
            )}
            {!fresh && (
                <>
                    <div className="pb-details">
                        <Text
                            label="Blueprint name"
                            value={info.name}
                            set={rename}
                        />
                        {(!choose || info.version !== "1.0.0") && (
                            <Text
                                label="Version"
                                value={info.version}
                                set={(version) =>
                                    change({ blueprint: { ...info, version } })
                                }
                            />
                        )}
                        <Text
                            label="Description (optional)"
                            value={info.description}
                            hint="What does it do?"
                            set={(description) =>
                                change({
                                    blueprint: {
                                        ...info,
                                        description: description || undefined,
                                    },
                                })
                            }
                        />
                    </div>
                    {issue && <small role="alert">{issue}</small>}
                </>
            )}
            <AnimatePresence>
                {pending && (
                    <Confirm
                        title="Switch templates?"
                        description="This replaces your current draft, including any files and advanced settings you changed."
                        action="Switch templates"
                        onClose={() => setPending(undefined)}
                        onConfirm={async () => {
                            await chooseTemplate(pending);
                            setPending(undefined);
                        }}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}

export function basicsIssue(info: Manifest["blueprint"]) {
    if (typeof info.name !== "string" || !info.name.trim())
        return "Give your blueprint a name.";
    if (new Blob([info.name]).size > 100)
        return "Use a shorter name. The limit is 100 bytes.";
    if (typeof info.version !== "string" || !info.version.trim())
        return "Enter a version, like 1.0.0.";
    if (new Blob([info.version]).size > 64)
        return "Use a shorter version. The limit is 64 bytes.";
}

function Review({
    model,
    draft,
    showSection,
}: Pick<BuilderProps, "model" | "draft" | "showSection">) {
    const apps = managedApplications(model);
    const ports = model.network?.ports ?? [];
    const variables = Object.values(model.variables ?? {});
    const menus = model.menus ?? [];
    const info = model.blueprint;
    const rows: [Section, string, string][] = [
        [
            "Package",
            "Instance",
            [model.environment?.image, describeSize(model.requirements)]
                .filter(Boolean)
                .join(" · ") || "Choose at installation",
        ],
        [
            "Applications",
            "Apps",
            apps
                .map(
                    (app) =>
                        (app.name || "Untitled") +
                        (app.start_automatically ? " (auto)" : " (manual)"),
                )
                .join(", ") || "None",
        ],
        [
            "Ports",
            "Suggested ports",
            ports
                .map(
                    (p) =>
                        (p.port ?? "Missing port") +
                        " / " +
                        String(p.protocol).toUpperCase(),
                )
                .join(", ") || "None",
        ],
        ["Installation", "Installer", model.installation?.script ?? "None"],
        [
            "Files",
            "Files",
            draft.files.length
                ? draft.files.length + 1 + " files including Blueprint.toml"
                : "Blueprint.toml",
        ],
    ];
    if (variables.length)
        rows.push([
            "Variables",
            "Settings",
            variables.length +
                " total · " +
                variables.filter((v) => v.default == null).length +
                " required at setup",
        ]);
    if (menus.length)
        rows.push(["Menus", "Menus", menus.map((m) => m.name).join(", ")]);

    return (
        <div className="pe-section">
            <div>
                <h2>
                    {info.name} <small>{info.version}</small>
                </h2>
                {info.description && (
                    <p className="muted">{info.description}</p>
                )}
            </div>
            <div className="pb-review">
                {rows.map(([section, label, value]) => (
                    <button
                        type="button"
                        key={section}
                        onClick={() => showSection(section)}
                        aria-label={
                            label + ", " + value + ". Edit in Advanced mode"
                        }
                    >
                        <span>{label}</span>
                        <strong>{value}</strong>
                        <ChevronRight size={15} />
                    </button>
                ))}
            </div>
            <small>
                Saving or downloading checks the package without installing it.
            </small>
        </div>
    );
}

export function BlueprintBuilder(props: BuilderProps) {
    const {
        setStep,
        model,
        draft,
        template,
        busy,
        children,
        change,
        commit,
        showSection,
    } = props;
    const blocked = draft === starter || !!basicsIssue(model.blueprint);
    const step = props.step;
    const issue = setupIssue(model, draft.files, template?.preset);
    const index = steps.indexOf(step);
    const panel = useRef<HTMLFieldSetElement>(null);
    function go(next: Step) {
        setStep(next);
        panel.current?.focus({ preventScroll: true });
        panel.current?.scrollIntoView({ block: "start" });
    }

    return (
        <fieldset
            ref={panel}
            tabIndex={-1}
            className="surface-panel pe-panel pb"
            disabled={busy}
        >
            <legend className="sr-only">Guided blueprint editor</legend>
            <nav aria-label="Blueprint steps">
                {steps.map((name, i) => (
                    <button
                        type="button"
                        key={name}
                        aria-current={step === name ? "step" : undefined}
                        disabled={(i > 0 && blocked) || (i === 2 && !!issue)}
                        onClick={() => go(name)}
                    >
                        <span>{i < index ? <Check size={14} /> : i + 1}</span>
                        {name}
                    </button>
                ))}
            </nav>
            {step === "Basics" ? (
                <Basics {...props} />
            ) : step === "Setup" ? (
                <Setup
                    model={model}
                    change={change}
                    files={draft.files}
                    commit={commit}
                    preset={template?.preset}
                    showSection={showSection}
                />
            ) : (
                <Review model={model} draft={draft} showSection={showSection} />
            )}
            {step === "Setup" && issue && (
                <p className="pb-help" role="status">
                    {issue}{" "}
                    {!template && (
                        <button
                            className="text-button"
                            type="button"
                            onClick={() => showSection("Package")}
                        >
                            Open Advanced mode
                        </button>
                    )}
                </p>
            )}
            <div className="pb-footer">
                {step !== "Basics" && (
                    <Button
                        className="secondary"
                        onClick={() => go(steps[index - 1])}
                    >
                        <ArrowLeft /> Back
                    </Button>
                )}
                {step === "Review" ? (
                    <div className="pe-actions">{children}</div>
                ) : (
                    <Button
                        disabled={blocked || (step === "Setup" && !!issue)}
                        onClick={() => go(steps[index + 1])}
                    >
                        {step === "Setup" ? "Review blueprint" : "Continue"}
                        <ArrowRight />
                    </Button>
                )}
            </div>
        </fieldset>
    );
}
