import { AppWindow } from "lucide-react";
import { field, optional, parseObject } from "@/lib/form-data";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FormDialog } from "@/components/forms/form-dialog";
import { Text } from "@/components/forms/form-fields";
import type { App } from "./application";

export function ApplicationForm({
    initial,
    onClose,
    save,
}: {
    initial?: App["config"];
    onClose: () => void;
    save: (data: unknown) => Promise<void>;
}) {
    async function submitApplication(form: FormData) {
        const values = parseObject(field(form, "environment")) ?? {};
        if (Object.values(values).some((v) => typeof v !== "string"))
            throw new Error("Environment values must be strings.");
        const args = String(form.get("args") ?? "");
        await save({
            name: field(form, "name"),
            user: optional(form, "user"),
            group: optional(form, "group"),
            command: field(form, "command"),
            working_directory: field(form, "directory"),
            args: args ? args.split("\n") : [],
            environment: values,
            shutdown: {
                timeout_seconds: Number(form.get("timeout")),
                signal: field(form, "signal"),
                stdin: optional(form, "stdin"),
            },
        });
    }

    return (
        <FormDialog
            title={initial ? "Edit application" : "Add application"}
            icon={initial ? undefined : AppWindow}
            action="Save"
            wide
            onClose={onClose}
            submit={submitApplication}
        >
            <Text
                name="name"
                label="Name"
                placeholder="api"
                value={initial?.name}
                required
            />
            <Text
                name="command"
                label="Executable"
                placeholder="/usr/local/bin/api"
                value={initial?.command}
                required
            />
            <Text
                name="args"
                label="Arguments · one per line"
                placeholder={"--port\n8080"}
                multi
                value={initial?.args.join("\n")}
            />
            <Text
                name="directory"
                label="Working directory"
                placeholder="/srv/api"
                required
                value={initial?.working_directory}
            />
            <div className="guest-grid">
                <Text
                    name="user"
                    label="User"
                    placeholder="Guest root"
                    value={initial?.user}
                />
                <Text
                    name="group"
                    label="Group"
                    placeholder="api"
                    value={initial?.group}
                />
            </div>
            <Text
                name="environment"
                label="Environment · JSON"
                multi
                value={JSON.stringify(initial?.environment ?? {}, null, 4)}
            />
            <div className="guest-grid">
                <Label>
                    Stop signal
                    <NativeSelect
                        name="signal"
                        defaultValue={initial?.shutdown.signal}
                    >
                        <option value="term">SIGTERM</option>
                        <option value="int">SIGINT</option>
                    </NativeSelect>
                </Label>
                <Label>
                    Timeout · seconds
                    <Input
                        name="timeout"
                        required
                        type="number"
                        min={1}
                        defaultValue={initial?.shutdown.timeout_seconds ?? 15}
                    />
                </Label>
            </div>
            <Text
                name="stdin"
                label="Shutdown input"
                value={initial?.shutdown.stdin}
            />
            <small>
                {initial
                    ? "Changes take effect on the next start."
                    : "Requires systemd. vNode Agent installs automatically if missing."}
            </small>
        </FormDialog>
    );
}
