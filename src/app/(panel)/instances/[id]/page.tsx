import { InstancePage } from "@/components/instances/detail";
export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <InstancePage key={id} id={id} admin={false} />;
}
