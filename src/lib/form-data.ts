export function field(form: FormData, key: string) {
    return String(form.get(key) ?? "").trim();
}

export function optional(form: FormData, key: string) {
    return field(form, key) || undefined;
}

export function parseObject(text: string) {
    if (!text.trim()) return undefined;
    const result = JSON.parse(text);
    if (!result || typeof result !== "object" || Array.isArray(result))
        throw new Error("Enter a JSON object.");
    return result;
}
