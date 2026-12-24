"use client";

import { useState } from "react";
import { useApiData } from "@/lib/use-api-data";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
    type Bridge,
    type Addressing,
    type IpPool,
    type PortPool,
    formatRanges,
} from "./network";
import type { NetworkResource } from "./network-input";

function Family({
    family,
    initial,
}: {
    family: "ipv4" | "ipv6";
    initial?: Addressing;
}) {
    const v4 = family === "ipv4";
    const gateway = initial?.[family];
    const [mode, setMode] = useState(
        !initial || gateway === "auto"
            ? "auto"
            : !gateway || gateway === "none"
              ? "off"
              : "manual",
    );
    const [dhcp, setDhcp] = useState(
        (v4 ? initial?.dhcp4_enabled : initial?.dhcp6_enabled) !== "false",
    );
    const nat = !initial || (v4 ? initial.nat4 : initial.nat6) === "true";
    return (
        <div className="network-family">
            <Label>
                {v4 ? "IPv4" : "IPv6"}
                <NativeSelect
                    name={family}
                    value={mode}
                    onChange={(event) => setMode(event.target.value)}
                >
                    <option value="auto">Automatic</option>
                    <option value="manual">Manual</option>
                    <option value="off">Off</option>
                </NativeSelect>
            </Label>
            {mode !== "off" && (
                <>
                    {mode === "manual" && (
                        <Label>
                            Gateway and prefix
                            <Input
                                name={family + "_address"}
                                defaultValue={
                                    gateway === "auto" || gateway === "none"
                                        ? ""
                                        : (gateway ?? "")
                                }
                                placeholder={
                                    v4 ? "10.44.0.1/24" : "fd00:44::1/64"
                                }
                                required
                            />
                        </Label>
                    )}
                    <div className="network-toggles">
                        <Label>
                            NAT
                            <Switch
                                name={family + "_nat"}
                                defaultChecked={nat}
                            />
                        </Label>
                        <Label>
                            {v4 ? "DHCP" : "DHCPv6"}
                            <Switch
                                name={family + "_dhcp"}
                                checked={dhcp}
                                onCheckedChange={setDhcp}
                            />
                        </Label>
                    </div>
                    {mode === "manual" && dhcp && (
                        <Label>
                            DHCP ranges
                            <Input
                                name={family + "_ranges"}
                                defaultValue={
                                    (v4 ? initial?.dhcp4 : initial?.dhcp6) ?? ""
                                }
                                placeholder={
                                    v4
                                        ? "10.44.0.100-10.44.0.199"
                                        : "fd00:44::100-fd00:44::199"
                                }
                            />
                            <small>
                                Separate ranges with commas. Leave space for
                                static IP pools.
                            </small>
                        </Label>
                    )}
                </>
            )}
        </div>
    );
}

export function BridgeFields({ item }: { item?: Bridge }) {
    const initial = item?.network?.addressing;
    return (
        <>
            <Label>
                Description
                <Input
                    name="description"
                    defaultValue={item?.network?.description ?? ""}
                    placeholder="Optional"
                    maxLength={512}
                />
            </Label>
            <div className="network-pair">
                <Family family="ipv6" initial={initial} />
                <Family family="ipv4" initial={initial} />
            </div>
            {!item && (
                <small>
                    For a static IP pool, choose Manual and specify the DHCP
                    ranges or turn DHCP off.
                </small>
            )}
            <details className="network-advanced">
                <summary>DNS and blocked destinations</summary>
                <div className="network-pair">
                    <Label>
                        DNS mode
                        <NativeSelect
                            name="dns_mode"
                            defaultValue={initial?.dns_mode ?? "managed"}
                        >
                            <option value="managed">Managed</option>
                            <option value="dynamic">Dynamic</option>
                            <option value="none">None</option>
                        </NativeSelect>
                    </Label>
                    <Label>
                        DNS domain
                        <Input
                            name="dns_domain"
                            defaultValue={initial?.dns_domain ?? ""}
                            placeholder="tenant.example"
                        />
                    </Label>
                </div>
                <Label>
                    DNS servers
                    <Input
                        name="dns_nameservers"
                        defaultValue={initial?.dns_nameservers ?? ""}
                        placeholder="2606:4700:4700::1111, 1.1.1.1"
                    />
                </Label>
                <Label>
                    Blocked destinations
                    <Textarea
                        name="blocked_destinations"
                        rows={2}
                        placeholder="One CIDR per line"
                    />
                    {item && (
                        <small>
                            vNode hides custom blocks. If configured, re-enter
                            the original list. vNode rejects changes to that
                            policy.
                        </small>
                    )}
                </Label>
            </details>
        </>
    );
}

function PortRangeFields({ port }: { port?: PortPool }) {
    return (
        <>
            <Label>
                Ports
                <Textarea
                    required
                    rows={2}
                    name="ports"
                    defaultValue={formatRanges(port?.ports ?? [])}
                    placeholder="8080, 25000-25100"
                />
                <small>
                    {port && port.assigned > 0
                        ? "Keep assigned ports in the pool and out of reservations."
                        : "Enter up to 4,096 ports as individual numbers or ranges."}
                </small>
            </Label>
            <Label>
                Reserved ports
                <Input
                    name="reserved"
                    defaultValue={formatRanges(port?.reserved ?? [])}
                    placeholder="25035-25039, 25060"
                />
            </Label>
        </>
    );
}

export function PoolFields({
    base,
    kind,
    bridges,
    item,
}: {
    base: string;
    kind: NetworkResource;
    bridges: Bridge[];
    item?: IpPool | PortPool;
}) {
    const [selected, setSelected] = useState(
        item?.network ?? (bridges.length === 1 ? bridges[0].name : ""),
    );
    const addressing = bridges.find((b) => b.name === selected)?.network
        ?.addressing;
    const ip = item && "addresses" in item ? item : undefined;
    const port = item && "ports" in item ? item : undefined;
    const editingAssignedPorts = port && port.assigned > 0;
    const aliases = useApiData<Record<string, string>>(
        kind === "port-pools" && !editingAssignedPorts
            ? base + "/allocation-aliases"
            : null,
    );
    const [listen, setListen] = useState(port?.listen_address ?? "");
    const alias = aliases.data?.[listen.trim()];
    const previous = ip?.addresses[0]?.first ?? port?.listen_address;
    const [preference, setPreference] = useState(
        previous && !previous.includes(":") ? "4" : "6",
    );
    if (editingAssignedPorts) {
        return (
            <>
                <input type="hidden" name="network" value={port.network} />
                <input
                    type="hidden"
                    name="family"
                    value={port.listen_address.includes(":") ? "6" : "4"}
                />
                <input type="hidden" name="protocol" value={port.protocol} />
                <input
                    type="hidden"
                    name="listen_address"
                    value={port.listen_address}
                />
                <div className="network-subnet">
                    <strong>
                        {port.protocol.toUpperCase()} · {port.listen_address}
                    </strong>{" "}
                    · {port.network}
                    <small>
                        {port.assigned_ports?.length
                            ? "Assigned ports: " +
                              formatRanges(port.assigned_ports)
                            : "Assigned ports: " + port.assigned + " in use"}
                    </small>
                </div>
                <PortRangeFields port={port} />
            </>
        );
    }
    const hasV6 =
        !addressing || !!(addressing.ipv6 && addressing.ipv6 !== "none");
    const hasV4 =
        !addressing || !!(addressing.ipv4 && addressing.ipv4 !== "none");
    const family = hasV6 && (preference === "6" || !hasV4) ? "6" : "4";
    const ipv6 = family === "6";
    const gateway = addressing?.[ipv6 ? "ipv6" : "ipv4"];
    const dhcp = addressing?.[ipv6 ? "dhcp6" : "dhcp4"];
    const nat = addressing?.[ipv6 ? "nat6" : "nat4"];
    const implicitRange =
        addressing &&
        !dhcp &&
        addressing[ipv6 ? "dhcp6_enabled" : "dhcp4_enabled"] !== "false";
    return (
        <>
            <div className="network-pair">
                <Label>
                    Managed bridge
                    <NativeSelect
                        name="network"
                        required
                        value={selected}
                        onChange={(event) => setSelected(event.target.value)}
                    >
                        <option disabled value="">
                            Select a bridge
                        </option>
                        {bridges.map((b) => (
                            <option key={b.name} value={b.name}>
                                {b.name}
                            </option>
                        ))}
                    </NativeSelect>
                </Label>
                <Label>
                    Address family
                    <NativeSelect
                        name="family"
                        value={family}
                        onChange={(event) => setPreference(event.target.value)}
                    >
                        <option value="6" disabled={!hasV6}>
                            IPv6
                        </option>
                        <option value="4" disabled={!hasV4}>
                            IPv4
                        </option>
                    </NativeSelect>
                </Label>
            </div>
            {gateway && gateway !== "none" && (
                <div className="network-subnet">
                    <strong>{gateway}</strong>
                    {nat === "true" && " · NAT"}
                    {dhcp && <small> · DHCP · {dhcp}</small>}
                    {kind === "ip-pools" && implicitRange && (
                        <small>
                            Static IP pools require an explicit DHCP range or
                            disabled DHCP on this bridge.
                        </small>
                    )}
                </div>
            )}
            {kind === "ip-pools" ? (
                <>
                    <Label>
                        Address ranges
                        <Textarea
                            name="addresses"
                            rows={3}
                            required
                            defaultValue={formatRanges(ip?.addresses ?? [])}
                            placeholder={
                                ipv6
                                    ? "fd00:44::10-fd00:44::ff"
                                    : "10.44.0.16/28, 10.44.0.45-10.44.0.50"
                            }
                        />
                        <small>
                            Separate {ipv6 ? "IPv6" : "IPv4"} addresses, CIDRs
                            or ranges with commas or new lines.
                        </small>
                    </Label>
                    <Label>
                        Reserved addresses
                        <Textarea
                            name="reserved"
                            defaultValue={formatRanges(item?.reserved ?? [])}
                            rows={2}
                            placeholder="Optional addresses or ranges within the pool"
                        />
                    </Label>
                    <Label className="network-public">
                        Public pool
                        <Switch name="public" defaultChecked={ip?.public} />
                    </Label>
                </>
            ) : (
                <>
                    <div className="network-pair">
                        <Label>
                            Protocol
                            <NativeSelect
                                name="protocol"
                                defaultValue={port?.protocol ?? "tcp"}
                            >
                                <option value="tcp">TCP</option>
                                <option value="udp">UDP</option>
                            </NativeSelect>
                        </Label>
                        <Label>
                            Listen address
                            <Input
                                required
                                name="listen_address"
                                list="allocation-listeners"
                                value={listen}
                                onChange={(event) =>
                                    setListen(event.target.value)
                                }
                                placeholder={
                                    ipv6 ? "2001:db8::10" : "192.0.2.10"
                                }
                            />
                        </Label>
                    </div>
                    <datalist id="allocation-listeners">
                        {Object.entries(aliases.data ?? {})
                            .filter(([ip]) => ip.includes(":") === ipv6)
                            .map(([ip, publicIp]) => (
                                <option key={ip} value={ip}>
                                    {publicIp}
                                </option>
                            ))}
                    </datalist>
                    {alias && (
                        <small>
                            Customers connect to <strong>{alias}</strong> on the
                            same ports.
                        </small>
                    )}
                    <PortRangeFields port={port} />
                </>
            )}
        </>
    );
}
