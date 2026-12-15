import { WorkspaceDetail } from "@/components/workspaces/detail";
export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <WorkspaceDetail id={id} key={id} />;
}
