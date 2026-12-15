export type NetworkResource = "networks" | "ip-pools" | "port-pools";

function field(form: FormData, key: string) {
    return String(form.get(key) ?? "").trim();
}

function list(form: FormData, key: string) {
    return field(form, key)
        .split(/[,\n]/)
        .map((value) => value.trim())
        .filter(Boolean);
}

function family(form: FormData, key: "ipv4" | "ipv6") {
    const mode = field(form, key);
    if (mode === "off") return null;
    return {
        address: mode === "auto" ? "auto" : field(form, key + "_address"),
        nat: form.has(key + "_nat"),
        dhcp: form.has(key + "_dhcp"),
        dhcp_ranges: list(form, key + "_ranges"),
    };
}

function windows(form: FormData, key: string) {
    return list(form, key).map((value) => {
        const match = /^(\d{1,5})(?:\s*-\s*(\d{1,5}))?$/.exec(value);
        if (!match)
            throw new Error("Enter single ports or ranges like 25000-25100.");
        const start = Number(match[1]);
        const end = Number(match[2] ?? match[1]);
        if (start < 1 || end < start || end > 65535)
            throw new Error(
                "Port ranges must run from low to high within 1–65535.",
            );
        return { start, end };
    });
}

export function networkInput(kind: NetworkResource, form: FormData) {
    const name = field(form, "name");
    if (kind === "networks")
        return {
            name,
            description: field(form, "description"),
            ipv6: family(form, "ipv6"),
            ipv4: family(form, "ipv4"),
            dns_domain: field(form, "dns_domain") || null,
            dns_mode: field(form, "dns_mode") || "managed",
            dns_nameservers: list(form, "dns_nameservers"),
            blocked_destinations: list(form, "blocked_destinations"),
        };
    const network = field(form, "network");
    if (!network) throw new Error("Choose a managed bridge.");
    const ipv6 = field(form, "family") === "6";
    const inputs =
        kind === "ip-pools"
            ? [...list(form, "addresses"), ...list(form, "reserved")]
            : [field(form, "listen_address")];
    if (inputs.some((value) => value.includes(":") !== ipv6)) {
        throw new Error(
            "Enter " +
                (ipv6 ? "IPv6" : "IPv4") +
                " addresses or change the address family.",
        );
    }
    if (kind === "ip-pools")
        return {
            name,
            network,
            addresses: list(form, "addresses"),
            reserved: list(form, "reserved"),
            public: form.has("public"),
        };
    return {
        name,
        network,
        protocol: field(form, "protocol"),
        listen_address: field(form, "listen_address"),
        ports: windows(form, "ports"),
        reserved: windows(form, "reserved"),
    };
}
