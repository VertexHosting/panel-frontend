import { Fragment } from "react";
import { Box } from "lucide-react";
import { formatDate } from "@/lib/format-date";
import { useApiData } from "@/lib/use-api-data";
import { bytes, MIB } from "@/lib/sizes";
import { Dialog } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import type { Preview } from "@/features/instances/creation/blueprint";
import type { SavedBlueprint } from "./blueprint-library";

export function BlueprintDetails({
    item,
    onClose,
    onCreate,
}: {
    item: SavedBlueprint;
    onClose: () => void;
    onCreate?: () => void;
}) {
    const { data, loading, error, refresh } = useApiData<Preview>(
        "/blueprints/" + item.id,
    );
    const fields = data ? previewFields(data) : [];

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
                    <dd>{formatDate(item.created_at)}</dd>
                    {fields.map(([name, value]) => (
                        <Fragment key={name}>
                            <dt>{name}</dt>
                            <dd>{value}</dd>
                        </Fragment>
                    ))}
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

function previewFields(preview: Preview) {
    const fields: [string, string][] = [];
    const {
        blueprint,
        environment,
        requirements,
        installer,
        applications,
        application,
        network,
        variables,
    } = preview;

    if (blueprint.author) fields.push(["Author", blueprint.author]);
    if (environment) {
        const image = [
            environment.image,
            environment.architecture,
            environment.instance_type,
        ];
        fields.push(["Image", image.filter(Boolean).join(" · ")]);
    }

    if (requirements) {
        const parts = [];
        if (requirements.vcpus) parts.push(requirements.vcpus + " vCPU");
        if (requirements.memory_mib)
            parts.push(bytes(requirements.memory_mib * MIB) + " memory");
        if (requirements.storage_mib)
            parts.push(bytes(requirements.storage_mib * MIB) + " storage");
        if (parts.length) fields.push(["Resources", parts.join(" · ")]);
    }

    if (installer) fields.push(["Installer", installer]);
    if (applications?.length) {
        const names = applications.map(
            (app) => app.name + " (" + app.key + ")",
        );
        fields.push(["Applications", names.join(", ")]);
    } else if (application) {
        fields.push(["Application", application]);
    }

    if (network?.ports.length) {
        const ports = network.ports.map(
            (port) => port.name + " " + port.port + "/" + port.protocol,
        );
        fields.push(["Ports", ports.join(", ")]);
    }

    const names = Object.values(variables).map((variable) => variable.name);
    if (names.length) fields.push(["Variables", names.join(", ")]);
    return fields;
}
