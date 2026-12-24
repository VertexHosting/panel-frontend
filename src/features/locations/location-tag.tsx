import type { LocationOption } from "./location";

export function LocationTag({ location }: { location?: LocationOption }) {
    if (!location) return null;
    const hex = location.color_hex?.replace(/^#/, "");
    const color = hex && /^[0-9a-f]{6}$/i.test(hex) ? `#${hex}` : "#8291e5";
    return (
        <span className="location-tag">
            <span style={{ backgroundColor: color }} aria-hidden="true" />
            {location.label}
        </span>
    );
}
