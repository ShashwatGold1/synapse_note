import { Extension } from "@tiptap/core";
import { Code } from "@tiptap/extension-code";
import { StarterKit } from "@tiptap/starter-kit";
import { Highlight } from "@tiptap/extension-highlight";
import { TextStyle, FontFamily, FontSize as TipTapFontSize, Color, BackgroundColor } from "@tiptap/extension-text-style";
import { TextAlign } from "@tiptap/extension-text-align";

// Match tldraw's configuration for these extensions
Code.config.excludes = undefined;

// Recreate tldraw's keyboard shift-enter tweak
const KeyboardShiftEnterTweak = Extension.create({
    name: "keyboardShiftEnterHandler",
    addKeyboardShortcuts() {
        return {
            "Shift-Enter": ({ editor }) => editor.commands.enter(),
        };
    },
});

export const extendedTipTapExtensions = [
    StarterKit.configure({
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        link: {
            openOnClick: false,
            autolink: true,
        },
    }),
    Highlight.configure({ multicolor: true }),
    KeyboardShiftEnterTweak,
    // New extensions for rich text formatting
    TextStyle,
    FontFamily.configure({ types: ["textStyle"] }),
    Color.configure({ types: ["textStyle"] }),
    BackgroundColor.configure({ types: ["textStyle"] }),
    TipTapFontSize,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
];

// Font families — tldraw's 4 built-in fonts
export const FONT_FAMILIES = [
    { label: "Draw", value: "var(--tl-font-draw)" },
    { label: "Sans", value: "var(--tl-font-sans)" },
    { label: "Serif", value: "var(--tl-font-serif)" },
    { label: "Mono", value: "var(--tl-font-mono)" },
];

// Font sizes available in the picker
export const FONT_SIZES = [
    "8px", "9px", "10px", "11px", "12px", "14px", "16px", "18px",
    "20px", "24px", "28px", "32px", "36px", "48px", "64px", "72px", "96px",
];

// Color presets
export const TEXT_COLORS = [
    { label: "Black", value: "#000000" },
    { label: "Dark Gray", value: "#4b5563" },
    { label: "Gray", value: "#9ca3af" },
    { label: "Red", value: "#ef4444" },
    { label: "Orange", value: "#f97316" },
    { label: "Yellow", value: "#eab308" },
    { label: "Green", value: "#22c55e" },
    { label: "Blue", value: "#3b82f6" },
    { label: "Purple", value: "#a855f7" },
    { label: "Pink", value: "#ec4899" },
    { label: "Teal", value: "#14b8a6" },
    { label: "Brown", value: "#92400e" },
    { label: "Dark Red", value: "#991b1b" },
    { label: "Dark Blue", value: "#1e3a5f" },
    { label: "White", value: "#ffffff" },
];

export const SHADOW_PRESETS = [
    { label: "None", value: "" },
    { label: "XS", value: "0 1px 2px rgba(0,0,0,0.15)" },
    { label: "SM", value: "0 2px 6px rgba(0,0,0,0.18)" },
    { label: "MD", value: "0 4px 12px rgba(0,0,0,0.22)" },
    { label: "LG", value: "0 8px 24px rgba(0,0,0,0.28)" },
    { label: "XL", value: "0 16px 40px rgba(0,0,0,0.35)" },
];

export const BORDER_COLORS = [
    { label: "None", value: "" },
    { label: "Black", value: "#000000" },
    { label: "Gray", value: "#9ca3af" },
    { label: "Red", value: "#ef4444" },
    { label: "Orange", value: "#f97316" },
    { label: "Yellow", value: "#eab308" },
    { label: "Green", value: "#22c55e" },
    { label: "Blue", value: "#3b82f6" },
    { label: "Purple", value: "#a855f7" },
    { label: "Pink", value: "#ec4899" },
    { label: "White", value: "#ffffff" },
];

export const BG_COLORS = [
    { label: "None", value: "" },
    { label: "White", value: "#ffffff" },
    { label: "Light Gray", value: "#f3f4f6" },
    { label: "Yellow", value: "#fef9c3" },
    { label: "Green", value: "#dcfce7" },
    { label: "Blue", value: "#dbeafe" },
    { label: "Pink", value: "#fce7f3" },
    { label: "Orange", value: "#ffedd5" },
    { label: "Purple", value: "#f3e8ff" },
    { label: "Red", value: "#fee2e2" },
    { label: "Teal", value: "#ccfbf1" },
    { label: "Dark", value: "#1e1e2e" },
    { label: "Black", value: "#000000" },
];

export const HIGHLIGHT_COLORS = [
    { label: "Yellow", value: "#fef08a" },
    { label: "Green", value: "#bbf7d0" },
    { label: "Blue", value: "#bfdbfe" },
    { label: "Pink", value: "#fbcfe8" },
    { label: "Orange", value: "#fed7aa" },
    { label: "Purple", value: "#e9d5ff" },
    { label: "None", value: "" },
];
