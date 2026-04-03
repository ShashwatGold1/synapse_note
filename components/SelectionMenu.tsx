"use client";

import { useEditor, useValue, TLShapePartial } from 'tldraw';
import { Copy, Trash2, Group, Ungroup, BringToFront, SendToBack, Star, Ghost } from 'lucide-react';

export default function SelectionMenu() {
    const editor = useEditor();

    // Reactively track selection count
    const selectionCount = useValue('selection count', () => {
        if (!editor) return 0;
        return editor.getSelectedShapeIds().length;
    }, [editor]);

    // Don't render if nothing selected
    if (!editor || selectionCount === 0) return null;

    return (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-white border border-zinc-200 px-3 py-2 rounded-full shadow-xl flex items-center gap-1 z-[2000] pointer-events-auto animate-in fade-in slide-in-from-top-2 duration-200">

            {/* Duplicate */}
            <button
                onClick={() => editor.duplicateShapes(editor.getSelectedShapeIds())}
                title="Duplicate"
                className="p-2 hover:bg-zinc-100 rounded-full transition-colors text-zinc-700"
            >
                <Copy size={16} />
            </button>

            <div className="w-px h-4 bg-zinc-200 mx-1" />

            {/* Grouping */}
            <button
                onClick={() => editor.groupShapes(editor.getSelectedShapeIds())}
                title="Group"
                className="p-2 hover:bg-zinc-100 rounded-full transition-colors text-zinc-700"
            >
                <Group size={16} />
            </button>
            <button
                onClick={() => editor.ungroupShapes(editor.getSelectedShapeIds())}
                title="Ungroup"
                className="p-2 hover:bg-zinc-100 rounded-full transition-colors text-zinc-700"
            >
                <Ungroup size={16} />
            </button>

            <div className="w-px h-4 bg-zinc-200 mx-1" />

            {/* Layer Order */}
            <button
                onClick={() => editor.bringToFront(editor.getSelectedShapeIds())}
                title="Bring to Front"
                className="p-2 hover:bg-zinc-100 rounded-full transition-colors text-zinc-700"
            >
                <BringToFront size={16} />
            </button>
            <button
                onClick={() => editor.sendToBack(editor.getSelectedShapeIds())}
                title="Send to Back"
                className="p-2 hover:bg-zinc-100 rounded-full transition-colors text-zinc-700"
            >
                <SendToBack size={16} />
            </button>

            <div className="w-px h-4 bg-zinc-200 mx-1" />

            {/* Pro Features: Platinum & Ghost */}
            <button
                onClick={() => {
                    const ids = editor.getSelectedShapeIds();
                    const updates = ids.map(id => {
                        const shape = editor.getShape(id);
                        if (!shape) return null;

                        // Toggle Platinum (Lock + Meta)
                        const isPlatinum = (shape.meta as any)?.isPlatinum;
                        return {
                            id,
                            type: shape.type,
                            isLocked: !isPlatinum,
                            meta: { ...shape.meta, isPlatinum: !isPlatinum }
                        };
                    }).filter(Boolean);

                    if (updates.length > 0) editor.updateShapes(updates as any);
                }}
                title="Toggle Platinum (Master Layer)"
                className="p-2 hover:bg-yellow-50 text-yellow-600 rounded-full transition-colors"
            >
                <Star size={16} />
            </button>
            <button
                onClick={() => {
                    const ids = editor.getSelectedShapeIds();
                    const updates = ids.map(id => {
                        const shape = editor.getShape(id);
                        if (!shape) return null;

                        // Toggle Ghost (Opacity + Meta)
                        const isGhost = (shape.meta as any)?.isGhost;
                        return {
                            id,
                            type: shape.type,
                            opacity: isGhost ? 1 : 0.3,
                            meta: { ...shape.meta, isGhost: !isGhost }
                        };
                    }).filter(Boolean);

                    if (updates.length > 0) editor.updateShapes(updates as any);
                }}
                title="Toggle Ghost Mode (Reference)"
                className="p-2 hover:bg-purple-50 text-purple-600 rounded-full transition-colors"
            >
                <Ghost size={16} />
            </button>

            <div className="w-px h-4 bg-zinc-200 mx-1" />

            {/* Delete */}
            <button
                onClick={() => editor.deleteShapes(editor.getSelectedShapeIds())}
                title="Delete"
                className="p-2 hover:bg-red-50 text-red-500 rounded-full transition-colors"
            >
                <Trash2 size={16} />
            </button>
        </div>
    )
}
