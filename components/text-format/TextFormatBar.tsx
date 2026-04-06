"use client";

import {
    track, useEditor, useValue,
    TldrawUiContextualToolbar,
    Box,
} from "tldraw";
import { useEffect, useRef, useState, useCallback, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import type { Editor as TiptapEditor } from "@tiptap/react";
import {
    Bold, Italic, Underline, Strikethrough,
    AlignLeft, AlignCenter, AlignRight, AlignJustify,
    Highlighter, List, ListOrdered, Code,
    ChevronDown, Baseline, PaintBucket, Square, BoxSelect,
} from "lucide-react";
import clsx from "clsx";
import { FONT_FAMILIES, TEXT_COLORS, HIGHLIGHT_COLORS, BG_COLORS, BORDER_COLORS, SHADOW_PRESETS } from "./extensions";
import {
    applyAllBgs, getShapeBg, setShapeBg,
    getShapeRadius, setShapeRadius,
    getShapeBorderColor, setShapeBorderColor,
    getShapeBorderWidth, setShapeBorderWidth,
    getShapeShadow, setShapeShadow,
} from "./shapeBg";

// ── Sticky prefs ──────────────────────────────────────────────────────────────
const STORAGE_KEY = "synapse-text-format-prefs";
function loadPrefs(): Record<string, string> {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}"); } catch { return {}; }
}
function savePrefs(patch: Record<string, string>) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadPrefs(), ...patch })); } catch { }
}

// ── Dropdown (portal-based to escape overflow:auto clipping) ─────────────────
function Dropdown({ trigger, children, className }: {
    trigger: React.ReactNode;
    children: (close: () => void) => React.ReactNode;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLDivElement>(null);
    const dropRef = useRef<HTMLDivElement>(null);
    const [pos, setPos] = useState({ top: 0, left: 0 });

    // Position the portal dropdown below the trigger
    useLayoutEffect(() => {
        if (!open || !triggerRef.current) return;
        const r = triggerRef.current.getBoundingClientRect();
        setPos({ top: r.bottom + 4, left: r.left });
    }, [open]);

    // Close on outside mousedown
    useEffect(() => {
        if (!open) return;
        const h = (e: MouseEvent) => {
            const t = e.target as Node;
            if (!triggerRef.current?.contains(t) && !dropRef.current?.contains(t)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, [open]);

    return (
        <div ref={triggerRef} className="relative">
            <div onMouseDown={e => { e.preventDefault(); e.stopPropagation(); setOpen(o => !o); }}>
                {trigger}
            </div>
            {open && typeof document !== "undefined" && createPortal(
                <div
                    ref={dropRef}
                    className={clsx("synapse-format-dropdown", className)}
                    style={{ position: "fixed", top: pos.top, left: pos.left }}
                    onMouseDown={e => e.preventDefault()}
                >
                    {children(() => setOpen(false))}
                </div>,
                document.body
            )}
        </div>
    );
}

// ── Toggle button ─────────────────────────────────────────────────────────────
function FmtBtn({ active, onClick, title, children }: {
    active?: boolean; onClick: () => void; title: string; children: React.ReactNode;
}) {
    return (
        <button
            title={title}
            onMouseDown={e => { e.preventDefault(); onClick(); }}
            className={clsx("synapse-fmt-btn tlui-button tlui-button__icon", active && "synapse-fmt-btn--active")}
        >
            {children}
        </button>
    );
}

function Sep() { return <span className="synapse-fmt-sep" />; }

// ── Font size input ───────────────────────────────────────────────────────────
function FontSizeInput({ value, onChange }: { value: string; onChange: (px: string) => void }) {
    const display = value.replace("px", "");
    const [draft, setDraft] = useState<string | null>(null);

    function commit(raw: string) {
        setDraft(null);
        const n = parseInt(raw, 10);
        if (!isNaN(n) && n > 0) onChange(`${Math.min(Math.max(n, 1), 999)}px`);
    }

    return (
        <input
            type="text"
            inputMode="numeric"
            title="Font size"
            className="synapse-fmt-size-input"
            value={draft ?? display}
            placeholder="–"
            onMouseDown={e => e.stopPropagation()}
            onChange={e => setDraft(e.target.value)}
            onBlur={e => commit(e.target.value)}
            onKeyDown={e => {
                if (e.key === "Enter") { e.preventDefault(); commit((e.target as HTMLInputElement).value); (e.target as HTMLInputElement).blur(); }
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                    const cur = parseInt(draft ?? display, 10) || 16;
                    const next = e.key === "ArrowUp" ? cur + 1 : cur - 1;
                    const px = `${Math.min(Math.max(next, 1), 999)}px`;
                    setDraft(String(next));
                    onChange(px);
                }
            }}
        />
    );
}

// ── Border radius input ───────────────────────────────────────────────────────
function BorderRadiusInput({ shapeId }: { shapeId: string }) {
    const [draft, setDraft] = useState<string | null>(null);
    const stored = getShapeRadius(shapeId).replace("px", "");

    function commit(raw: string) {
        setDraft(null);
        const n = parseInt(raw, 10);
        if (!isNaN(n) && n >= 0) setShapeRadius(shapeId, n > 0 ? `${Math.min(n, 999)}px` : "");
        else if (raw.trim() === "") setShapeRadius(shapeId, "");
    }

    return (
        <input
            type="text"
            inputMode="numeric"
            title="Border radius"
            className="synapse-fmt-size-input"
            placeholder="r"
            value={draft ?? stored}
            onMouseDown={e => e.stopPropagation()}
            onChange={e => setDraft(e.target.value)}
            onBlur={e => commit(e.target.value)}
            onKeyDown={e => {
                if (e.key === "Enter") { e.preventDefault(); commit((e.target as HTMLInputElement).value); (e.target as HTMLInputElement).blur(); }
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                    const cur = parseInt(draft ?? stored, 10) || 0;
                    const next = Math.max(0, e.key === "ArrowUp" ? cur + 1 : cur - 1);
                    setDraft(String(next));
                    setShapeRadius(shapeId, next > 0 ? `${next}px` : "");
                }
            }}
        />
    );
}

// ── Border width input ────────────────────────────────────────────────────────
function BorderWidthInput({ shapeId }: { shapeId: string }) {
    const [draft, setDraft] = useState<string | null>(null);
    const stored = getShapeBorderWidth(shapeId).replace("px", "");

    function commit(raw: string) {
        setDraft(null);
        const n = parseInt(raw, 10);
        if (!isNaN(n) && n >= 0) setShapeBorderWidth(shapeId, n > 0 ? `${Math.min(n, 99)}px` : "");
        else if (raw.trim() === "") setShapeBorderWidth(shapeId, "");
    }

    return (
        <input
            type="text"
            inputMode="numeric"
            title="Border width"
            className="synapse-fmt-size-input"
            placeholder="bw"
            value={draft ?? stored}
            onMouseDown={e => e.stopPropagation()}
            onChange={e => setDraft(e.target.value)}
            onBlur={e => commit(e.target.value)}
            onKeyDown={e => {
                if (e.key === "Enter") { e.preventDefault(); commit((e.target as HTMLInputElement).value); (e.target as HTMLInputElement).blur(); }
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    e.preventDefault();
                    const cur = parseInt(draft ?? stored, 10) || 0;
                    const next = Math.max(0, e.key === "ArrowUp" ? cur + 1 : cur - 1);
                    setDraft(String(next));
                    setShapeBorderWidth(shapeId, next > 0 ? `${next}px` : "");
                }
            }}
        />
    );
}

// ── Inner toolbar (reads tiptap state) ────────────────────────────────────────
function FormatBarInner({ textEditor, shapeId }: { textEditor: TiptapEditor; shapeId: string }) {
    const [, setTick] = useState(0);

    useEffect(() => {
        const bump = () => setTick(t => t + 1);
        textEditor.on("selectionUpdate", bump);
        textEditor.on("update", bump);
        return () => { textEditor.off("selectionUpdate", bump); textEditor.off("update", bump); };
    }, [textEditor]);

    // Apply sticky prefs when a fresh editor mounts
    const prefsApplied = useRef(false);
    useEffect(() => {
        if (prefsApplied.current) return;
        prefsApplied.current = true;
        const p = loadPrefs();
        const cmds = textEditor.chain().focus().selectAll() as any;
        if (p.fontFamily) cmds.setFontFamily(p.fontFamily);
        if (p.fontSize) cmds.setFontSize(p.fontSize);
        if (p.color) cmds.setColor(p.color);
        cmds.setTextSelection(textEditor.state.doc.content.size).run();
        // Restore all shape backgrounds from storage
        applyAllBgs();
    }, [textEditor]);

    const chain = useCallback(() => textEditor.chain().focus(), [textEditor]);

    const isBold = textEditor.isActive("bold");
    const isItalic = textEditor.isActive("italic");
    const isUnderline = textEditor.isActive("underline");
    const isStrike = textEditor.isActive("strike");
    const isCode = textEditor.isActive("code");
    const isBullet = textEditor.isActive("bulletList");
    const isOrdered = textEditor.isActive("orderedList");
    const isAlignCenter = textEditor.isActive({ textAlign: "center" });
    const isAlignRight = textEditor.isActive({ textAlign: "right" });
    const isAlignJustify = textEditor.isActive({ textAlign: "justify" });

    const activeFont = textEditor.getAttributes("textStyle")?.fontFamily ?? "";
    const activeSize = textEditor.getAttributes("textStyle")?.fontSize ?? "";
    const activeColor = textEditor.getAttributes("textStyle")?.color ?? "";
    const activeHL = textEditor.getAttributes("highlight")?.color ?? "";

    const prefs = loadPrefs();

    const [activeBg, setActiveBg] = useState(() => getShapeBg(shapeId));
    const [activeBorderColor, setActiveBorderColor] = useState(() => getShapeBorderColor(shapeId));
    const [activeShadow, setActiveShadow] = useState(() => getShapeShadow(shapeId));

    function applyBg(value: string) {
        setShapeBg(shapeId, value);
        setActiveBg(value);
    }
    function applyBorderColor(value: string) {
        setShapeBorderColor(shapeId, value);
        setActiveBorderColor(value);
    }
    function applyShadow(value: string) {
        setShapeShadow(shapeId, value);
        setActiveShadow(value);
    }
    const displayFont = activeFont
        ? (FONT_FAMILIES.find(f => f.value === activeFont)?.label ?? activeFont.split(",")[0].replace(/['"]/g, ""))
        : (FONT_FAMILIES.find(f => f.value === prefs.fontFamily)?.label ?? "Font");
    const displaySize = activeSize || prefs.fontSize || "Size";

    return (
        <div className="synapse-format-bar" onMouseDown={e => e.preventDefault()}>

            {/* Row 1: Font + Size + B I U S Code + Bg + Radius */}
            <div className="synapse-fmt-row">
                <Dropdown trigger={
                    <button className="synapse-fmt-select tlui-button" title="Font family"
                        style={{ fontFamily: activeFont || prefs.fontFamily || "var(--tl-font-sans)" }}>
                        <span className="synapse-fmt-select__label">{displayFont}</span>
                        <ChevronDown size={11} />
                    </button>
                }>
                    {(close) => FONT_FAMILIES.map(f => (
                        <button key={f.label}
                            className={clsx("synapse-fmt-item", activeFont === f.value && "synapse-fmt-item--active")}
                            style={{ fontFamily: f.value }}
                            onMouseDown={e => { e.preventDefault(); savePrefs({ fontFamily: f.value }); chain().setFontFamily(f.value).run(); close(); }}
                        >{f.label}</button>
                    ))}
                </Dropdown>

                <FontSizeInput
                    value={activeSize || prefs.fontSize || ""}
                    onChange={(px) => { savePrefs({ fontSize: px }); (chain() as any).setFontSize(px).run(); }}
                />

                <Sep />

                <FmtBtn active={isBold} onClick={() => chain().toggleBold().run()} title="Bold (Ctrl+B)"><Bold size={14} /></FmtBtn>
                <FmtBtn active={isItalic} onClick={() => chain().toggleItalic().run()} title="Italic (Ctrl+I)"><Italic size={14} /></FmtBtn>
                <FmtBtn active={isUnderline} onClick={() => chain().toggleUnderline().run()} title="Underline (Ctrl+U)"><Underline size={14} /></FmtBtn>
                <FmtBtn active={isStrike} onClick={() => chain().toggleStrike().run()} title="Strikethrough"><Strikethrough size={14} /></FmtBtn>
                <FmtBtn active={isCode} onClick={() => chain().toggleCode().run()} title="Inline code"><Code size={14} /></FmtBtn>

                <Sep />

                {/* Background fill */}
                <Dropdown trigger={
                    <button className="synapse-fmt-color-btn tlui-button tlui-button__icon" title="Background color">
                        <PaintBucket size={14} />
                        <span className="synapse-fmt-color-swatch" style={{ background: activeBg || "transparent", border: "1px solid #e5e7eb" }} />
                    </button>
                }>
                    {(close) => (
                        <div className="synapse-fmt-color-grid">
                            {BG_COLORS.map(c => (
                                <button key={c.label} title={c.label}
                                    className={clsx("synapse-fmt-color-dot", c.value === "" && "synapse-fmt-color-dot--none", activeBg === c.value && "synapse-fmt-color-dot--active")}
                                    style={c.value ? { background: c.value, border: c.value === "#ffffff" ? "1px solid #e5e7eb" : undefined } : undefined}
                                    onMouseDown={e => { e.preventDefault(); applyBg(c.value); close(); }}
                                >{c.value === "" && "×"}</button>
                            ))}
                        </div>
                    )}
                </Dropdown>

                {/* Border radius input */}
                <BorderRadiusInput shapeId={shapeId} />

                {/* Border color */}
                <Dropdown trigger={
                    <button className="synapse-fmt-color-btn tlui-button tlui-button__icon" title="Border color">
                        <Square size={14} />
                        <span className="synapse-fmt-color-swatch" style={{ background: activeBorderColor || "transparent", border: "1px solid #e5e7eb" }} />
                    </button>
                }>
                    {(close) => (
                        <div className="synapse-fmt-color-grid">
                            {BORDER_COLORS.map(c => (
                                <button key={c.label} title={c.label}
                                    className={clsx("synapse-fmt-color-dot", c.value === "" && "synapse-fmt-color-dot--none", activeBorderColor === c.value && "synapse-fmt-color-dot--active")}
                                    style={c.value ? { background: c.value, border: c.value === "#ffffff" ? "1px solid #e5e7eb" : undefined } : undefined}
                                    onMouseDown={e => { e.preventDefault(); applyBorderColor(c.value); close(); }}
                                >{c.value === "" && "×"}</button>
                            ))}
                        </div>
                    )}
                </Dropdown>

                {/* Border width input */}
                <BorderWidthInput shapeId={shapeId} />

                {/* Shadow */}
                <Dropdown trigger={
                    <button className="synapse-fmt-select tlui-button" title="Shadow" style={{ minWidth: 40 }}>
                        <BoxSelect size={14} />
                        <ChevronDown size={11} />
                    </button>
                }>
                    {(close) => SHADOW_PRESETS.map(s => (
                        <button key={s.label}
                            className={clsx("synapse-fmt-item", activeShadow === s.value && "synapse-fmt-item--active")}
                            onMouseDown={e => { e.preventDefault(); applyShadow(s.value); close(); }}
                        >{s.label}</button>
                    ))}
                </Dropdown>
            </div>

            <div className="synapse-fmt-row-break" />

            {/* Row 2: Color + Highlight + Align + Lists */}
            <div className="synapse-fmt-row">
                <Dropdown trigger={
                    <button className="synapse-fmt-color-btn tlui-button tlui-button__icon" title="Text color">
                        <Baseline size={14} />
                        <span className="synapse-fmt-color-swatch" style={{ background: activeColor || prefs.color || "#000000" }} />
                    </button>
                }>
                    {(close) => (
                        <div className="synapse-fmt-color-grid">
                            {TEXT_COLORS.map(c => (
                                <button key={c.value} title={c.label}
                                    className={clsx("synapse-fmt-color-dot", (activeColor === c.value || (!activeColor && prefs.color === c.value)) && "synapse-fmt-color-dot--active")}
                                    style={{ background: c.value, border: c.value === "#ffffff" ? "1px solid #e5e7eb" : undefined }}
                                    onMouseDown={e => { e.preventDefault(); savePrefs({ color: c.value }); if (c.value) chain().setColor(c.value).run(); else chain().unsetColor().run(); close(); }}
                                />
                            ))}
                        </div>
                    )}
                </Dropdown>

                <Dropdown trigger={
                    <button className="synapse-fmt-color-btn tlui-button tlui-button__icon" title="Highlight">
                        <Highlighter size={14} />
                        <span className="synapse-fmt-color-swatch" style={{ background: activeHL || prefs.highlight || "#fef08a", border: "1px solid #e5e7eb" }} />
                    </button>
                }>
                    {(close) => (
                        <div className="synapse-fmt-color-grid">
                            {HIGHLIGHT_COLORS.map(c => (
                                <button key={c.value || "none"} title={c.label}
                                    className={clsx("synapse-fmt-color-dot", c.value === "" && "synapse-fmt-color-dot--none", activeHL === c.value && "synapse-fmt-color-dot--active")}
                                    style={c.value ? { background: c.value, border: "1px solid #e5e7eb" } : undefined}
                                    onMouseDown={e => { e.preventDefault(); savePrefs({ highlight: c.value }); if (c.value) chain().setHighlight({ color: c.value }).run(); else chain().unsetHighlight().run(); close(); }}
                                >{c.value === "" && "×"}</button>
                            ))}
                        </div>
                    )}
                </Dropdown>

                <Sep />

                <FmtBtn active={!isAlignCenter && !isAlignRight && !isAlignJustify} onClick={() => (chain() as any).setTextAlign("left").run()} title="Align left"><AlignLeft size={14} /></FmtBtn>
                <FmtBtn active={isAlignCenter} onClick={() => (chain() as any).setTextAlign("center").run()} title="Align center"><AlignCenter size={14} /></FmtBtn>
                <FmtBtn active={isAlignRight} onClick={() => (chain() as any).setTextAlign("right").run()} title="Align right"><AlignRight size={14} /></FmtBtn>
                <FmtBtn active={isAlignJustify} onClick={() => (chain() as any).setTextAlign("justify").run()} title="Justify"><AlignJustify size={14} /></FmtBtn>

                <Sep />

                <FmtBtn active={isBullet} onClick={() => chain().toggleBulletList().run()} title="Bullet list"><List size={14} /></FmtBtn>
                <FmtBtn active={isOrdered} onClick={() => chain().toggleOrderedList().run()} title="Numbered list"><ListOrdered size={14} /></FmtBtn>
            </div>
        </div>
    );
}

// ── Outer: mirrors DefaultRichTextToolbar — uses track() + TldrawUiContextualToolbar ──
function useIsMousingDown(textEditor: TiptapEditor | null) {
    const [isDown, setIsDown] = useState(false);
    useEffect(() => {
        if (!textEditor) return;
        let t: ReturnType<typeof setTimeout>;
        const set = (v: boolean) => { clearTimeout(t); t = setTimeout(() => setIsDown(v), 16); };
        const down = () => set(true);
        const up = () => set(false);
        const downEvents = ["touchstart", "pointerdown", "mousedown"];
        const upEvents = ["touchend", "pointerup", "mouseup"];
        downEvents.forEach(ev => textEditor.view.dom.addEventListener(ev, down));
        upEvents.forEach(ev => document.body.addEventListener(ev, up));
        return () => {
            clearTimeout(t);
            downEvents.forEach(ev => { if (textEditor.isInitialized) textEditor.view.dom.removeEventListener(ev, down); });
            upEvents.forEach(ev => document.body.removeEventListener(ev, up));
        };
    }, [textEditor]);
    return isDown;
}

const TextFormatBar = track(function TextFormatBar() {
    const editor = useEditor();
    const textEditor = useValue("textEditor", () => editor.getRichTextEditor(), [editor]) as TiptapEditor | null;

    const [currentSelection, setCurrentSelection] = useState<any>(null);
    const previousSelectionBounds = useRef<Box | undefined>(undefined);
    const isMousingDown = useIsMousingDown(textEditor);

    useEffect(() => {
        if (!textEditor) return;
        const handle = ({ editor: te }: { editor: TiptapEditor }) => setCurrentSelection(te.state.selection);
        textEditor.on("selectionUpdate", handle);
        handle({ editor: textEditor });
        return () => { textEditor.off("selectionUpdate", handle); };
    }, [textEditor]);

    const getSelectionBounds = useCallback(() => {
        const selection = window.getSelection();
        if (!currentSelection || !selection || selection.rangeCount === 0 || selection.isCollapsed) return;
        const boxes: Box[] = [];
        for (let i = 0; i < selection.rangeCount; i++) {
            const r = selection.getRangeAt(i);
            const rect = r.getBoundingClientRect();
            boxes.push(new Box(rect.x, rect.y, rect.width, rect.height));
        }
        if (!boxes.length) return;
        const bounds = Box.Common(boxes);
        previousSelectionBounds.current = bounds;
        return bounds;
    }, [currentSelection]);

    // Hide on coarse pointer (mobile) — tldraw handles mobile differently
    if (editor.getInstanceState().isCoarsePointer || !textEditor) return null;

    const shapeId = editor.getEditingShapeId() ?? "";

    return (
        <TldrawUiContextualToolbar
            className="tlui-rich-text__toolbar"
            getSelectionBounds={getSelectionBounds}
            isMousingDown={isMousingDown}
            changeOnlyWhenYChanges={true}
            label="Text formatting"
        >
            <FormatBarInner textEditor={textEditor} shapeId={shapeId} />
        </TldrawUiContextualToolbar>
    );
});

export default TextFormatBar;
