"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { endpoint } from "@/features/allocations/allocations";

export type Placement = {
    vnode_id: string;
    label: string;
    score: number;
    networking: {
        automatic?: boolean;
        ports?: {
            address: string;
            name: string;
            public_port: number;
            protocol: string;
            guest_port: number;
        }[];
    };
};

export function PlacementReview({
    proposal,
    onDiscard,
}: {
    proposal: Placement;
    onDiscard: () => void;
}) {
    const ports = proposal.networking.ports ?? [];
    const card = useRef<HTMLDivElement>(null);
    useEffect(() => {
        card.current?.focus();
    }, []);
    return (
        <div
            className="allocation-suggestions"
            ref={card}
            tabIndex={-1}
            role="group"
            aria-label="Review placement"
        >
            <div className="guest-bar">
                <strong>
                    {proposal.label} · {proposal.score}% load
                </strong>
                <Button type="button" className="secondary" onClick={onDiscard}>
                    Discard preview
                </Button>
            </div>
            {ports.length === 0 && <span>No public ports selected</span>}
            {ports.map((port) => (
                <div key={port.name} className="allocation-suggestion">
                    <strong>
                        {port.name} · {port.protocol.toUpperCase()}
                    </strong>
                    <span>
                        {endpoint(port.address, port.public_port)} → guest port{" "}
                        {port.guest_port}
                    </span>
                </div>
            ))}
            <small>
                Nothing is reserved yet. vPanel checks availability again when
                you confirm.
            </small>
        </div>
    );
}
