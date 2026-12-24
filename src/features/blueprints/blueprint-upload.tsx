import { useState } from "react";
import { FileUp, Package } from "lucide-react";
import { toast } from "sonner";
import { bytes } from "@/lib/sizes";
import { ErrorNotice } from "@/components/feedback";
import { FormDialog } from "@/components/forms/form-dialog";
import { Label } from "@/components/ui/label";
import { maxBlueprintBytes, uploadBlueprint } from "./repository-api";

export function BlueprintUpload({
    onClose,
    onSaved,
}: {
    onClose: () => void;
    onSaved: () => void;
}) {
    const [file, setFile] = useState<File>();
    const error = file ? fileError(file) : "";

    async function savePackage() {
        if (!file || error) throw new Error(error || "Choose a .vbp file.");
        const saved = await uploadBlueprint(file);
        toast.success(saved.name + " " + saved.version + " saved");
        onSaved();
    }

    return (
        <FormDialog
            title="Upload blueprint"
            icon={Package}
            action="Save package"
            onClose={onClose}
            disabled={!file || !!error}
            submit={savePackage}
        >
            <Label className="blueprint-picker bp-upload">
                <FileUp size={22} />
                <strong>
                    {file ? file.name : "Choose a .vbp file or drop it here"}
                </strong>
                <small>
                    {file
                        ? bytes(file.size) + " · Choose another file"
                        : "10 MB maximum per package"}
                </small>
                <input
                    type="file"
                    accept=".vbp"
                    aria-label="Blueprint package"
                    onChange={(event) => setFile(event.target.files?.[0])}
                />
            </Label>
            {error && <ErrorNotice message={error} />}
            <p className="muted">
                Each upload saves a separate copy. Existing packages and running
                instances stay unchanged.
            </p>
        </FormDialog>
    );
}

function fileError(file: File) {
    if (!/\.vbp$/i.test(file.name) || !file.size)
        return "Choose a non-empty .vbp file.";
    if (file.size > maxBlueprintBytes)
        return "The entire .vbp file must be 10 MB or smaller.";
    return "";
}
