import { usePolledApiData } from "@/lib/use-polled-api-data";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { ConsoleStream } from "@/features/instances/console-stream";
import { primaryApplication, type App } from "./application";
import { ApplicationPower } from "./application-power";

export function PrimaryConsole({
    base,
    open,
    stopped,
    canControl,
    canStream,
    instanceBusy,
}: {
    base: string;
    canControl: boolean;
    canStream: boolean;
    instanceBusy: boolean;
    open: () => void;
    stopped: boolean;
}) {
    const list = usePolledApiData<App[]>(base + "/applications", 30000, true);
    const app = primaryApplication(list.data);
    const target = app ? base + "/applications/" + app.id : null;
    const live = canControl && !stopped && !!target;
    const detail = usePolledApiData<App>(live ? target : null, 6000, live);
    if (list.error && !list.data)
        return <ErrorNotice message={list.error} retry={list.refresh} />;
    if (!list.data) return <Skeleton />;
    if (!list.data.length) return null;
    if (!app || stopped)
        return (
            <section className="guest-card">
                <div className="guest-bar">
                    <h2>{app?.config.name ?? "Application console"}</h2>
                    <Button className="secondary" onClick={open}>
                        Applications
                    </Button>
                </div>
                <p className="muted">
                    {!app
                        ? "No primary application selected. Individual consoles are available in Applications."
                        : "Start the instance to connect to the console."}
                </p>
            </section>
        );
    const controls = canControl && target && (
        <ApplicationPower
            key={target}
            target={target}
            app={detail.data?.id === app.id ? detail.data : app}
            disabled={instanceBusy || detail.loading}
            refresh={detail.refresh}
        />
    );
    if (!canStream)
        return (
            <section className="guest-card">
                <div className="guest-bar">
                    <h2>{app.config.name}</h2>
                    {controls}
                </div>
                {detail.error && (
                    <ErrorNotice
                        message={detail.error}
                        retry={detail.refresh}
                    />
                )}
            </section>
        );

    const path = target + "/console";
    return (
        <ConsoleStream
            key={path}
            path={path}
            kind="console"
            application={app.config.name}
            openApplications={open}
            controls={controls}
            appState={
                detail.data?.id === app.id
                    ? detail.data.status?.state
                    : undefined
            }
        />
    );
}
