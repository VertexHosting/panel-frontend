import { VNodeDetails } from "@/features/vnodes/vnode-details";

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <VNodeDetails key={id} id={id} />;
}
