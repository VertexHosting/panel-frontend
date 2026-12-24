import { WorkspaceDetails } from "@/features/workspaces/workspace-details";

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <WorkspaceDetails id={id} key={id} />;
}
