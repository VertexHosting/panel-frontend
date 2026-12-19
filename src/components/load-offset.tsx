"use client";

import { Slider } from "radix-ui";
import { useId } from "react";
import { signedOffset } from "@/lib/node-telemetry";
import { NodeLoadInfo } from "./node-load-info";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import "./load-offset.css";

export function LoadOffset({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const id = useId();
    const hint = id + "-hint";
    // Let the number field keep an unfinished edit while the thumb stays on the track.
    const offset = Math.max(
        -100,
        Math.min(100, Math.round(Number(value) || 0)),
    );
    return (
        <div className="load-offset">
            <div className="load-offset-heading">
                <div className="flex items-center gap-1">
                    <Label htmlFor={id}>{label}</Label>
                    <NodeLoadInfo />
                </div>
                <Input
                    id={id}
                    type="number"
                    min={-100}
                    max={100}
                    step={1}
                    required
                    value={value}
                    aria-describedby={hint}
                    onChange={(e) => onChange(e.target.value)}
                />
            </div>
            <Slider.Root
                className="load-offset-slider"
                min={-100}
                max={100}
                step={1}
                dir="ltr"
                value={[offset]}
                onValueChange={([next]) => onChange(String(next))}
            >
                <Slider.Track className="load-offset-track">
                    <span
                        style={{
                            left: 50 + Math.min(offset, 0) / 2 + "%",
                            width: Math.abs(offset) / 2 + "%",
                        }}
                    />
                </Slider.Track>
                <Slider.Thumb
                    className="load-offset-thumb"
                    aria-label={label}
                    aria-valuetext={signedOffset(offset)}
                    aria-describedby={hint}
                />
            </Slider.Root>
            <div className="load-offset-scale" dir="ltr">
                <span>−100</span>
                <button
                    type="button"
                    aria-label="Reset load offset to zero"
                    onClick={() => onChange("0")}
                >
                    0
                </button>
                <span>+100</span>
            </div>
            <small id={hint}>
                Negative values favor this node for new instances. Positive
                values favor other nodes.
            </small>
        </div>
    );
}
