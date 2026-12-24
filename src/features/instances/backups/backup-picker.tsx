import { useState } from "react";
import { Check, ChevronRight, File, Folder, X } from "lucide-react";
import { useApiData } from "@/lib/use-api-data";
import { bytes } from "@/lib/sizes";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { FilePath, type Entry } from "@/features/instances/files/file-table";

export type Selection = { include: string[]; exclude: string[] };

export function initialSelection(scope: string): Selection {
    return { include: scope ? ["/"] : [], exclude: [] };
}

function covers(parent: string, child: string) {
    return parent === "/" || parent === child || child.startsWith(parent + "/");
}

export function FilePicker({
    base,
    scope,
    selection,
    change,
}: {
    base: string;
    scope: string;
    selection: Selection;
    change: (next: Selection) => void;
}) {
    const [dir, setDir] = useState("/");
    const [search, setSearch] = useState("");
    const query = new URLSearchParams({ path: dir });
    if (scope) query.set("application_id", scope);
    const list = useApiData<{ entries: Entry[] }>(base + "/files?" + query);
    const { include, exclude } = selection;
    const all = include.includes("/");
    function navigate(path: string) {
        setDir(path);
        setSearch("");
    }

    // Checking a folder includes its descendants. Unchecking a child of a
    // selected folder creates a single exclusion for that whole subtree.
    function toggle(path: string, on: boolean) {
        const keep = (p: string) => !covers(path, p);
        const next = {
            include: include.filter(keep),
            exclude: exclude.filter(keep),
        };
        const inherited = next.include.some((parent) => covers(parent, path));
        if (on && !inherited) next.include.push(path);
        if (!on && inherited) next.exclude.push(path);
        change(next);
    }
    const items = (list.data?.entries ?? []).filter(
        (e) =>
            (e.type === "directory" || e.type === "file") &&
            e.name.toLowerCase().includes(search.trim().toLowerCase()),
    );
    const blocked = exclude.some((p) => covers(p, dir));
    const selected = all ? "All files" : include.length + " selected";
    return (
        <div className="backup-picker">
            <div className="guest-bar">
                <strong>Files to back up</strong>
                <button
                    type="button"
                    className="backup-link"
                    onClick={() =>
                        change({ include: all ? [] : ["/"], exclude: [] })
                    }
                >
                    {all ? "Clear selection" : "Select all"}
                </button>
            </div>
            <div className="backup-browser">
                <div className="backup-location">
                    <FilePath dir={dir} navigate={navigate} />
                </div>
                <Input
                    type="search"
                    aria-label="Find files in this folder"
                    placeholder="Find in this folder"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") e.preventDefault();
                    }}
                />
                <div className="backup-entries" key={dir}>
                    {list.loading && <Skeleton />}
                    {list.error && (
                        <ErrorNotice
                            message={list.error}
                            retry={list.refresh}
                        />
                    )}
                    {blocked && (
                        <small>
                            This folder is excluded. Include it again to select
                            individual files.
                        </small>
                    )}
                    {!list.loading && !list.error && !items.length && (
                        <small>
                            {search ? "No matches" : "No files or folders here"}
                        </small>
                    )}
                    {items.map((item) => {
                        const path = (dir === "/" ? "" : dir) + "/" + item.name;
                        const included =
                            include.some((p) => covers(p, path)) &&
                            !exclude.some((p) => covers(p, path));
                        const folder = item.type === "directory";
                        const partial =
                            folder &&
                            (included ? exclude : include).some((p) =>
                                covers(path, p),
                            );
                        return (
                            <div key={item.name} className="backup-entry">
                                <Checkbox
                                    aria-label={"Include " + item.name}
                                    disabled={blocked}
                                    checked={
                                        partial ? "indeterminate" : included
                                    }
                                    onCheckedChange={(v) =>
                                        toggle(path, v === true)
                                    }
                                />
                                <button
                                    type="button"
                                    disabled={!folder && blocked}
                                    onClick={() =>
                                        folder
                                            ? navigate(path)
                                            : toggle(path, !included)
                                    }
                                >
                                    {folder ? (
                                        <Folder size={16} />
                                    ) : (
                                        <File size={16} />
                                    )}
                                    <span>{item.name}</span>
                                    {folder ? (
                                        <ChevronRight size={14} />
                                    ) : (
                                        <small>{bytes(item.size_bytes)}</small>
                                    )}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
            <div className="guest-tools backup-summary">
                <Check size={14} />
                {selected}
                {exclude.length > 0 && " · " + exclude.length + " excluded"}
            </div>
            {(exclude.length > 0 || (!all && include.length > 0)) && (
                <div className="backup-selection">
                    {[...include.filter((p) => p !== "/"), ...exclude].map(
                        (path) => {
                            const excluded = exclude.includes(path);
                            return (
                                <Button
                                    className="secondary"
                                    type="button"
                                    size="sm"
                                    key={path}
                                    onClick={() => toggle(path, excluded)}
                                    title={path}
                                    aria-label={
                                        (excluded ? "Include " : "Remove ") +
                                        path
                                    }
                                >
                                    <span>
                                        {excluded ? "Skip " : ""}
                                        {path.slice(1)}
                                    </span>
                                    <X />
                                </Button>
                            );
                        },
                    )}
                </div>
            )}
        </div>
    );
}
