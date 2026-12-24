import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { endpoint } from "@/features/allocations/allocations";
import styles from "./port-example.module.css";

function validPort(value: string) {
    return /^\d+$/.test(value) && Number(value) > 0 && Number(value) <= 65535;
}

export function PortExample() {
    const [family, setFamily] = useState("IPv6");
    const [outside, setOutside] = useState("4430");
    const [inside, setInside] = useState("8080");
    const host = family === "IPv6" ? "2001:db8::20" : "192.0.2.20";
    const guest = family === "IPv6" ? "fd00::7" : "10.0.0.7";

    return (
        <div className={styles.example}>
            <div className={styles.inputs}>
                <Label>
                    Family
                    <NativeSelect
                        value={family}
                        onChange={(event) => setFamily(event.target.value)}
                    >
                        <option>IPv6</option>
                        <option>IPv4</option>
                    </NativeSelect>
                </Label>
                <Label>
                    Public port
                    <Input
                        type="number"
                        min={1}
                        max={65535}
                        value={outside}
                        aria-invalid={!validPort(outside)}
                        onChange={(event) => setOutside(event.target.value)}
                    />
                </Label>
                <Label>
                    Guest port
                    <Input
                        type="number"
                        min={1}
                        max={65535}
                        value={inside}
                        aria-invalid={!validPort(inside)}
                        onChange={(event) => setInside(event.target.value)}
                    />
                </Label>
            </div>
            <div className={styles.flow} aria-live="polite" aria-atomic="true">
                {validPort(outside) && validPort(inside) ? (
                    <>
                        <div>
                            Clients connect to
                            <strong>{endpoint(host, Number(outside))}</strong>
                        </div>
                        <ArrowRight size={18} aria-label="Forwards to" />
                        <div>
                            App listens on
                            <strong>{endpoint(guest, Number(inside))}</strong>
                        </div>
                    </>
                ) : (
                    <span>Use whole port numbers from 1 to 65535.</span>
                )}
            </div>
        </div>
    );
}
