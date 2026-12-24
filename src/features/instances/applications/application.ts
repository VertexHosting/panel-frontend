export type App = {
    id: string;
    primary?: boolean;
    config: {
        name: string;
        command: string;
        args: string[];
        working_directory: string;
        user?: string;
        group?: string;
        environment: Record<string, string>;
        shutdown: { timeout_seconds: number; signal: string; stdin?: string };
    };
    status?: { state: string; exit_code: number | null };
};

export function primaryApplication(apps: App[] | null) {
    return apps?.length === 1 ? apps[0] : apps?.find((app) => app.primary);
}
