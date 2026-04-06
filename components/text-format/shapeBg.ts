// Persists and applies shape-level styles (bg, radius, border, shadow) via CSS injection.

const STYLE_ID = "synapse-shape-style";

type ShapeStyles = {
    bg?: string;
    radius?: string;
    borderColor?: string;
    borderWidth?: string;
    shadow?: string;
};

const STORE_KEY = "synapse-shape-styles-v2";

function loadAll(): Record<string, ShapeStyles> {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}"); } catch { return {}; }
}
function saveAll(map: Record<string, ShapeStyles>) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch { }
}

function buildCSS(map: Record<string, ShapeStyles>): string {
    return Object.entries(map).map(([id, s]) => {
        const parts: string[] = [];
        if (s.bg) parts.push(`background-color: ${s.bg} !important`);
        if (s.radius) parts.push(`border-radius: ${s.radius} !important`);
        if (s.borderColor && s.borderWidth) {
            parts.push(`border: ${s.borderWidth} solid ${s.borderColor} !important`);
            parts.push(`box-sizing: border-box !important`);
        } else if (s.borderColor) {
            parts.push(`border: 1px solid ${s.borderColor} !important`);
            parts.push(`box-sizing: border-box !important`);
        } else if (s.borderWidth) {
            parts.push(`border-width: ${s.borderWidth} !important`);
            parts.push(`border-style: solid !important`);
            parts.push(`box-sizing: border-box !important`);
        }
        if (s.shadow) parts.push(`box-shadow: ${s.shadow} !important`);
        return parts.length ? `.tl-shape[data-shape-id="${id}"] { ${parts.join("; ")}; }` : "";
    }).filter(Boolean).join("\n");
}

function getStyleEl(): HTMLStyleElement {
    let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!el) {
        el = document.createElement("style");
        el.id = STYLE_ID;
        document.head.appendChild(el);
    }
    return el;
}

function refresh() {
    getStyleEl().textContent = buildCSS(loadAll());
}

function update(shapeId: string, patch: Partial<ShapeStyles>) {
    const all = loadAll();
    all[shapeId] = { ...all[shapeId], ...patch };
    // Clean up empty values
    Object.keys(all[shapeId]).forEach(k => {
        if (!all[shapeId][k as keyof ShapeStyles]) delete all[shapeId][k as keyof ShapeStyles];
    });
    if (!Object.keys(all[shapeId]).length) delete all[shapeId];
    saveAll(all);
    refresh();
}

export function applyAllBgs() { refresh(); }

export function getShapeStyle(shapeId: string): ShapeStyles {
    return loadAll()[shapeId] ?? {};
}

export function setShapeBg(shapeId: string, value: string) { update(shapeId, { bg: value }); }
export function getShapeBg(shapeId: string) { return getShapeStyle(shapeId).bg ?? ""; }

export function setShapeRadius(shapeId: string, value: string) { update(shapeId, { radius: value }); }
export function getShapeRadius(shapeId: string) { return getShapeStyle(shapeId).radius ?? ""; }

export function setShapeBorderColor(shapeId: string, value: string) { update(shapeId, { borderColor: value }); }
export function getShapeBorderColor(shapeId: string) { return getShapeStyle(shapeId).borderColor ?? ""; }

export function setShapeBorderWidth(shapeId: string, value: string) { update(shapeId, { borderWidth: value }); }
export function getShapeBorderWidth(shapeId: string) { return getShapeStyle(shapeId).borderWidth ?? ""; }

export function setShapeShadow(shapeId: string, value: string) { update(shapeId, { shadow: value }); }
export function getShapeShadow(shapeId: string) { return getShapeStyle(shapeId).shadow ?? ""; }
