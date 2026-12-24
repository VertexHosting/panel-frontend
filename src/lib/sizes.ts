export const MB = 1_000_000;
export const GB = 1_000_000_000;
export const MIB = 1_048_576;

// These are wire limits in bytes. Changing the display unit must not change them.
export const byteLimits = {
    blueprintUpload: 32 * MIB,
    blueprintManifest: 65_536,
    blueprintFile: 8 * MIB,
    blueprintUnpacked: 24 * MIB,
    menuScript: 262_144,
    extensionManifest: 32_768,
    themeManifest: 8_192,
    themeCss: 512_000,
    consoleInput: 8_192,
};

const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];

function formatBytes(value: number, limit: boolean) {
    let unit = 0;
    while (value >= 1000 && unit < units.length - 1) {
        value /= 1000;
        unit++;
    }
    // Never suggest a maximum the server would reject.
    if (limit) value = Math.floor(value * 100) / 100;
    if (Math.round(value * 100) === 100_000 && unit < units.length - 1) {
        value = 1;
        unit++;
    }
    return (
        value.toLocaleString(undefined, { maximumFractionDigits: 2 }) +
        " " +
        units[unit]
    );
}

export function bytes(value: number | null) {
    return value == null ? "—" : formatBytes(value, false);
}

export function byteLimit(value: number) {
    return formatBytes(value, true);
}
