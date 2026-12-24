import type { Field } from "@/components/forms/resource-form";

const geography = "Geography";
const internal = "Internal details";

export const locationFields: Field[] = [
    {
        key: "label",
        label: "Name",
        required: true,
        placeholder: "Frankfurt, Germany",
    },
    {
        key: "slug",
        label: "Short name",
        placeholder: "de-fra",
        required: true,
        hint: "Lowercase letters, numbers and hyphens.",
    },
    {
        key: "accepts_deployments",
        label: "Accept new deployments",
        type: "checkbox",
        hint: "Turn off to pause new instances on every vNode here.",
    },
    {
        key: "is_public",
        label: "List publicly",
        type: "checkbox",
        hint: "Shares both names, geography, coordinates and availability with anyone.",
    },
    {
        key: "country_code",
        label: "Country code",
        placeholder: "DE",
        maxLength: 2,
        group: geography,
    },
    {
        key: "city",
        label: "City",
        placeholder: "Frankfurt",
        group: geography,
    },
    {
        key: "region",
        label: "Region",
        placeholder: "Hesse",
        group: geography,
    },
    {
        key: "timezone",
        label: "Time zone",
        placeholder: "Europe/Berlin",
        group: geography,
    },
    {
        key: "latitude",
        label: "Latitude",
        type: "number",
        min: -90,
        max: 90,
        step: "any",
        placeholder: "50.1109",
        group: geography,
    },
    {
        key: "longitude",
        label: "Longitude",
        type: "number",
        min: -180,
        max: 180,
        step: "any",
        placeholder: "8.6821",
        group: geography,
    },
    {
        key: "position",
        label: "Display order",
        type: "number",
        min: 0,
        max: 2147483647,
        required: true,
        hint: "Lower numbers appear first.",
        group: "Display settings",
    },
    {
        key: "color_hex",
        label: "Color",
        type: "color",
        group: "Display settings",
    },
    {
        key: "provider",
        label: "Provider",
        placeholder: "Hosting provider",
        group: internal,
    },
    {
        key: "datacenter",
        label: "Datacenter",
        placeholder: "FRA-01",
        group: internal,
    },
    {
        key: "description",
        label: "Description",
        type: "textarea",
        placeholder: "Central Europe · Frankfurt region",
        group: internal,
    },
];
