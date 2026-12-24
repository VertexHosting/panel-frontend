"use client";

import { useState, useEffect } from "react";
import { PersonalAppearance } from "@/features/themes/personal-appearance";
import { PageHeader } from "@/components/page-header";
import { Switch } from "@/components/ui/switch";
import { useAdvancedInstanceControls } from "@/features/instances/use-advanced-instance-controls";

export default function PreferencesPage() {
    const [advanced, setAdvanced] = useAdvancedInstanceControls();
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        setReduced(localStorage.getItem("vertex-reduce-motion") === "true");
    }, []);
    return (
        <>
            <PageHeader title="Preferences" />
            <PersonalAppearance />
            <section className="account-group">
                <h2>This browser</h2>
                <div className="settings-group">
                    <section className="settings-row">
                        <div>
                            <h2 id="advanced-controls">
                                Advanced instance controls
                            </h2>
                            <p className="muted">
                                Show the guest shell, logs, agent tools,
                                technical details and extra file actions.
                            </p>
                        </div>
                        <Switch
                            aria-labelledby="advanced-controls"
                            checked={advanced}
                            onCheckedChange={setAdvanced}
                        />
                    </section>
                    <section className="settings-row">
                        <div>
                            <h2 id="reduce-motion">Reduce motion</h2>
                            <p className="muted">
                                Limit interface animations. Your system
                                preference is always respected.
                            </p>
                        </div>
                        <Switch
                            aria-labelledby="reduce-motion"
                            checked={reduced}
                            onCheckedChange={(checked) => {
                                setReduced(checked);
                                localStorage.setItem(
                                    "vertex-reduce-motion",
                                    String(checked),
                                );
                                window.dispatchEvent(
                                    new Event("vertex-motion-change"),
                                );
                                document.documentElement.dataset.reduceMotion =
                                    String(checked);
                            }}
                        />
                    </section>
                </div>
            </section>
        </>
    );
}
