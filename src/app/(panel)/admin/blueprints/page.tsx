"use client";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence } from "motion/react";
import {
    BookOpen,
    Box,
    ChevronDown,
    Download,
    FileUp,
    FilePenLine,
    Pencil,
    Package,
    Trash2,
    Upload,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth, allowed } from "@/lib/auth";
import { useData, date } from "@/lib/data";
import { bytes, MIB } from "@/lib/sizes";
import {
    Confirm,
    Dialog,
    ErrorNotice,
    PageHeader,
    Skeleton,
} from "@/components/common";
import {
    BlueprintLibrary,
    type SavedBlueprint,
} from "@/components/blueprint-library";
import { Form } from "@/components/instances/forms";
import { CreateInstance } from "@/components/instances/list";
import type { Preview } from "@/components/instances/blueprint";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const maxBytes = 10_000_000;

type Action =
    | { kind: "upload" }
    | { kind: "details" | "delete" | "create"; item: SavedBlueprint };

function Guide() {
    return (
        <details className="bp-guide">
            <summary>
                <BookOpen size={19} />
                <span>
                    <strong>Vertex Blueprint Packages</strong>
                    <small>
                        A .vbp file describes how to install and run one or more
                        applications inside an instance.
                    </small>
                </span>
                <ChevronDown size={17} />
            </summary>
            <div>
                <p>
                    A package is a ZIP archive with a{" "}
                    <code>Blueprint.toml</code> manifest. It can include an
                    shared installer, bundled files, editable variables and
                    suggested resources or ports. Each app has its own command,
                    working directory, environment, startup order and menus.
                </p>
                <p>
                    Upload a package once, then select it when creating or
                    reinstalling an instance. Review the defaults, fill in
                    variables and choose which ports to publish. vPanel sends
                    the resolved instructions to vNode.
                </p>
                <p>
                    <strong>Only install packages you trust.</strong> Uploading
                    and previewing run no scripts. During installation, the
                    installer runs as root inside the guest. Reinstalling can
                    change existing files.
                </p>
            </div>
        </details>
    );
}

function UploadPackage({
    onClose,
    onSaved,
}: {
    onClose: () => void;
    onSaved: () => void;
}) {
    const [file, setFile] = useState<File>();
    const error = !file
        ? ""
        : !/\.vbp$/i.test(file.name) || !file.size
          ? "Choose a non-empty .vbp file."
          : file.size > maxBytes
            ? "The entire .vbp file must be 10 MB or smaller."
            : "";

    return (
        <Form
            title="Upload blueprint"
            icon={Package}
            action="Save package"
            onClose={onClose}
            disabled={!file || !!error}
            submit={async () => {
                if (!file || error)
                    throw new Error(error || "Choose a .vbp file.");
                const body = new FormData();
                body.set("blueprint", file);
                const saved = await api<SavedBlueprint>(
                    "/blueprints",
                    "POST",
                    body,
                );
                toast.success(saved.name + " " + saved.version + " saved");
                onSaved();
            }}
        >
            <Label className="blueprint-picker bp-upload">
                <FileUp size={22} />
                <strong>
                    {file ? file.name : "Choose a .vbp file or drop it here"}
                </strong>
                <small>
                    {file
                        ? bytes(file.size) + " · Choose another file"
                        : "10 MB maximum per package"}
                </small>
                <input
                    type="file"
                    accept=".vbp"
                    aria-label="Blueprint package"
                    onChange={(event) => setFile(event.target.files?.[0])}
                />
            </Label>
            {error && <ErrorNotice message={error} />}
            <p className="muted">
                Each upload saves a separate copy. Existing packages and running
                instances stay unchanged.
            </p>
        </Form>
    );
}

function PackageDetails({
    item,
    onClose,
    onCreate,
}: {
    item: SavedBlueprint;
    onClose: () => void;
    onCreate?: () => void;
}) {
    const { data, loading, error, refresh } = useData<Preview>(
        "/blueprints/" + item.id,
    );
    const limits = data?.requirements;
    const requirements = [
        limits?.vcpus && limits.vcpus + " vCPU",
        limits?.memory_mib && bytes(limits.memory_mib * MIB) + " memory",
        limits?.storage_mib && bytes(limits.storage_mib * MIB) + " storage",
    ].filter(Boolean);
    return (
        <Dialog title={item.name} onClose={onClose}>
            <div className="bp-details">
                <p className="muted">
                    {item.identifier} · {item.version}
                </p>
                {loading && <Skeleton />}
                {error && <ErrorNotice message={error} retry={refresh} />}
                {data?.blueprint.description && (
                    <p>{data.blueprint.description}</p>
                )}
                <dl>
                    <dt>Package</dt>
                    <dd>
                        {item.filename} · {bytes(item.size_bytes)}
                    </dd>
                    <dt>Uploaded</dt>
                    <dd>{date(item.created_at)}</dd>
                    {data?.blueprint.author && (
                        <>
                            <dt>Author</dt>
                            <dd>{data.blueprint.author}</dd>
                        </>
                    )}
                    {data?.environment && (
                        <>
                            <dt>Image</dt>
                            <dd>
                                {[
                                    data.environment.image,
                                    data.environment.architecture,
                                    data.environment.instance_type,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </dd>
                        </>
                    )}
                    {!!requirements.length && (
                        <>
                            <dt>Resources</dt>
                            <dd>{requirements.join(" · ")}</dd>
                        </>
                    )}
                    {data?.installer && (
                        <>
                            <dt>Installer</dt>
                            <dd>{data.installer}</dd>
                        </>
                    )}
                    {!!data?.applications?.length && (
                        <>
                            <dt>Applications</dt>
                            <dd>
                                {data.applications
                                    .map(
                                        (app) =>
                                            app.name + " (" + app.key + ")",
                                    )
                                    .join(", ")}
                            </dd>
                        </>
                    )}
                    {!data?.applications?.length && data?.application && (
                        <>
                            <dt>Application</dt>
                            <dd>{data.application}</dd>
                        </>
                    )}
                    {!!data?.network?.ports.length && (
                        <>
                            <dt>Ports</dt>
                            <dd>
                                {data.network.ports
                                    .map(
                                        (port) =>
                                            port.name +
                                            " " +
                                            port.port +
                                            "/" +
                                            port.protocol,
                                    )
                                    .join(", ")}
                            </dd>
                        </>
                    )}
                    {data && !!Object.keys(data.variables).length && (
                        <>
                            <dt>Variables</dt>
                            <dd>
                                {Object.values(data.variables)
                                    .map((variable) => variable.name)
                                    .join(", ")}
                            </dd>
                        </>
                    )}
                    <dt>SHA-256</dt>
                    <dd>
                        <code>{item.sha256}</code>
                    </dd>
                </dl>
            </div>
            <div className="dialog-actions">
                <Button className="secondary" onClick={onClose}>
                    Close
                </Button>
                {onCreate && data && (
                    <Button onClick={onCreate}>
                        <Box />
                        Create instance
                    </Button>
                )}
            </div>
        </Dialog>
    );
}

export default function Blueprints() {
    const { access } = useAuth();
    const can = (bit: number) => allowed(access, bit);
    const canCreate = [80, 112, 113, 122, 163].every(can);
    const [action, setAction] = useState<Action | null>(null);
    const [revision, setRevision] = useState(0);
    const close = () => setAction(null);
    const reload = () => setRevision((value) => value + 1);

    return (
        <>
            <PageHeader
                title="Blueprints"
                actions={
                    can(161) && (
                        <>
                            <Button className="secondary" asChild>
                                <Link href="/admin/blueprints/editor">
                                    <FilePenLine /> Open package editor
                                </Link>
                            </Button>
                            <Button
                                onClick={() => setAction({ kind: "upload" })}
                            >
                                <Upload />
                                Upload blueprint
                            </Button>
                        </>
                    )
                }
            />
            <Guide />
            <BlueprintLibrary
                key={revision}
                onSelect={(item) => setAction({ kind: "details", item })}
                actions={
                    can(162) || can(164)
                        ? (item) => (
                              <>
                                  {can(161) && can(162) && (
                                      <Button
                                          variant="ghost"
                                          size="icon"
                                          asChild
                                      >
                                          <Link
                                              href={
                                                  "/admin/blueprints/editor/" +
                                                  item.id
                                              }
                                              aria-label={
                                                  "Edit " + item.filename
                                              }
                                              title="Edit package"
                                              prefetch={false}
                                          >
                                              <Pencil />
                                          </Link>
                                      </Button>
                                  )}
                                  {can(162) && (
                                      <Button
                                          variant="ghost"
                                          size="icon"
                                          asChild
                                      >
                                          <a
                                              href={
                                                  (process.env
                                                      .NEXT_PUBLIC_API_URL ??
                                                      "http://localhost:22016") +
                                                  "/v1/blueprints/" +
                                                  item.id +
                                                  "/download"
                                              }
                                              download={item.filename}
                                              title="Download package"
                                              aria-label={
                                                  "Download " + item.filename
                                              }
                                          >
                                              <Download />
                                          </a>
                                      </Button>
                                  )}
                                  {can(164) && (
                                      <Button
                                          variant="ghost"
                                          size="icon"
                                          aria-label={"Delete " + item.filename}
                                          title="Delete package"
                                          onClick={() =>
                                              setAction({
                                                  kind: "delete",
                                                  item,
                                              })
                                          }
                                      >
                                          <Trash2 />
                                      </Button>
                                  )}
                              </>
                          )
                        : undefined
                }
            />
            <AnimatePresence mode="wait">
                {action?.kind === "upload" && (
                    <UploadPackage
                        key="upload"
                        onClose={close}
                        onSaved={reload}
                    />
                )}
                {action?.kind === "details" && (
                    <PackageDetails
                        key="details"
                        item={action.item}
                        onClose={close}
                        onCreate={
                            canCreate
                                ? () =>
                                      setAction({
                                          kind: "create",
                                          item: action.item,
                                      })
                                : undefined
                        }
                    />
                )}
                {action?.kind === "create" && (
                    <CreateInstance
                        key="create"
                        initial={action.item}
                        onClose={close}
                    />
                )}
                {action?.kind === "delete" && (
                    <Confirm
                        key="delete"
                        title="Delete blueprint?"
                        description={`This permanently removes ${action.item.filename} (${action.item.version}, ${action.item.sha256.slice(0, 10)}) from the library. Existing instances keep their installed files.`}
                        action="Delete package"
                        onClose={close}
                        onConfirm={async () => {
                            await api(
                                "/blueprints/" + action.item.id,
                                "DELETE",
                            );
                            toast.success("Package deleted");
                            reload();
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
