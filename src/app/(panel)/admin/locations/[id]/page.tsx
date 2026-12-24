import { LocationDetails } from "@/features/locations/location-details";

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <LocationDetails key={id} id={id} />;
}
