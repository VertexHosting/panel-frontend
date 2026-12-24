import type { Field } from "@/components/forms/resource-form";
import type { LocationOption } from "@/features/locations/location";

const name: Field = {
    key: "label",
    label: "Name",
    required: true,
    placeholder: "Frankfurt 01",
};
const description: Field = {
    key: "description",
    label: "Description",
    type: "textarea",
    placeholder: "High-memory host for background workers",
};
const deployments: Field = {
    key: "accepts_deployments",
    label: "Accept new deployments",
    type: "checkbox",
    hint: "Requires an open location. Existing instances keep running.",
};
const offset: Field = {
    key: "load_offset",
    label: "Load offset",
    type: "load-offset",
};
const endpoint: Field = {
    key: "endpoint",
    label: "API endpoint",
    required: true,
};
const credential: Field = {
    key: "api_token",
    label: "API key",
    placeholder: "Paste the vNode API key",
    required: true,
    type: "password",
};

export function registrationFields(locations?: LocationOption[]): Field[] {
    return [
        name,
        locationField(locations),
        { ...endpoint, placeholder: "https://fra-01.example.com" },
        credential,
        deployments,
        offset,
        description,
    ];
}

export function detailFields(locations?: LocationOption[]): Field[] {
    return [name, locationField(locations), deployments, offset, description];
}

export function connectionFields(canChangeEndpoint: boolean): Field[] {
    return canChangeEndpoint ? [endpoint, credential] : [credential];
}

export function locationLabel(location: LocationOption) {
    return location.label + " (" + location.slug + ")";
}

// Without permission to list locations, the user can still supply a known ID.
function locationField(locations?: LocationOption[]): Field {
    return {
        key: "location_id",
        label: "Location",
        placeholder: locations ? "Choose a location" : "Location ID",
        required: true,
        options: locations?.map((location) => ({
            value: location.id,
            label: locationLabel(location),
        })),
    };
}
