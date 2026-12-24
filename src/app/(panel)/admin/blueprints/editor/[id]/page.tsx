import { BlueprintEditor } from "@/features/blueprints/editor/blueprint-editor";

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <BlueprintEditor key={id} id={id} />;
}
