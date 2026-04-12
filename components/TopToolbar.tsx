"use client";

import { useEditor, useValue, createShapeId } from "tldraw";
import {
    MousePointer2, Hand, Pencil, Type, Square, Undo2, Redo2, MoreHorizontal,
    Moon, Sun, Grid, Magnet, ZoomIn, ZoomOut, Maximize, Scan, Copy, Trash2, CheckSquare, Network
} from "lucide-react";
import clsx from "clsx";
import { useState, useRef, useEffect } from "react";
import { DEFAULT_MINDMAP, computeLayout, layoutBounds } from "./MindMapShape";

export default function TopToolbar() {
    const editor = useEditor();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        }
        if (isMenuOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isMenuOpen]);

    const currentToolId = useValue('currentToolId', () => {
        if (!editor) return 'select';
        return editor.getCurrentToolId();
    }, [editor]);

    const canUndo = useValue('canUndo', () => editor?.getCanUndo(), [editor]);
    const canRedo = useValue('canRedo', () => editor?.getCanRedo(), [editor]);

    // Track states for menu items
    const isGridMode = useValue('isGridMode', () => editor.getInstanceState().isGridMode, [editor]);
    const isSnapMode = useValue('isSnapMode', () => editor.user.getIsSnapMode(), [editor]);

    if (!editor) return null;

    const toggleGrid = () => editor.updateInstanceState({ isGridMode: !isGridMode });
    const toggleSnap = () => editor.user.updateUserPreferences({ isSnapMode: !isSnapMode });

    const insertMindMap = () => {
        const flat = computeLayout(DEFAULT_MINDMAP, 'h');
        const { w, h } = layoutBounds(flat);
        const vp = editor.getViewportScreenCenter();
        const pt = editor.screenToPage(vp);
        const id = createShapeId();
        editor.createShape({
            id,
            type: 'mindmap',
            x: pt.x - w / 2,
            y: pt.y - h / 2,
            props: { w, h, data: JSON.stringify(DEFAULT_MINDMAP), bg: 'transparent', dir: 'h' },
        });
        editor.setCurrentTool('select');
        editor.select(id);
        setIsMenuOpen(false);
    };

    return (
        <div
            ref={menuRef}
            className="responsive-toolbar absolute top-4 left-1/2 z-[2000] pointer-events-auto flex items-start gap-1 transition-transform duration-300 ease-in-out max-md:left-auto max-md:right-2 max-md:transform-none max-md:top-2"
            style={{ transform: 'translateX(calc(-50% + var(--sidebar-offset, 0px)))' }}
        >
            <div className="bg-white/90 backdrop-blur border border-zinc-200 p-1 md:p-1.5 rounded-full shadow-lg flex items-center gap-0.5 md:gap-1 shadow-zinc-200/50">
                {/* History Controls */}
                <div className="flex items-center gap-0.5 px-0.5 md:px-1 border-r border-zinc-200 mr-0.5 md:mr-1">
                    <button
                        onClick={() => editor.undo()}
                        disabled={!canUndo}
                        className="p-2 rounded-full hover:bg-zinc-100 active:bg-zinc-200 disabled:opacity-30 disabled:hover:bg-transparent text-zinc-700 transition-colors"
                        title="Undo"
                    >
                        <Undo2 size={16} className="md:w-[18px] md:h-[18px]" />
                    </button>
                    <button
                        onClick={() => editor.redo()}
                        disabled={!canRedo}
                        className="p-2 rounded-full hover:bg-zinc-100 active:bg-zinc-200 disabled:opacity-30 disabled:hover:bg-transparent text-zinc-700 transition-colors"
                        title="Redo"
                    >
                        <Redo2 size={16} className="md:w-[18px] md:h-[18px]" />
                    </button>
                </div>

                {/* Mind Map Insert */}
                <div className="flex items-center px-0.5 md:px-1 border-r border-zinc-200 mr-0.5 md:mr-1">
                    <button
                        onClick={insertMindMap}
                        className="p-2 rounded-full hover:bg-zinc-100 active:bg-zinc-200 text-zinc-700 transition-colors flex items-center gap-1"
                        title="Insert Mind Map"
                    >
                        <Network size={16} className="md:w-[18px] md:h-[18px]" />
                        <span className="text-xs font-medium hidden md:inline pr-0.5">Mind Map</span>
                    </button>
                </div>

                {/* More Menu Trigger */}
                <div className="flex items-center gap-0.5 px-0.5 md:px-1 ml-0.5 md:ml-1 relative">
                    <button
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        className={clsx(
                            "p-2 rounded-full transition-colors",
                            isMenuOpen ? "bg-zinc-100 text-zinc-900" : "hover:bg-zinc-100 active:bg-zinc-200 text-zinc-700"
                        )}
                        title="Menu"
                    >
                        <MoreHorizontal size={16} className="md:w-[18px] md:h-[18px]" />
                    </button>
                </div>
            </div>

            {/* Enhanced Dropdown Menu */}
            {isMenuOpen && (
                <div className="absolute top-full right-0 mt-2 w-48 md:w-56 bg-white border border-zinc-200 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col items-stretch text-xs">

                    {/* Section: Preferences */}
                    <div className="p-1 border-b border-zinc-100">
                        <div className="px-3 py-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Preferences</div>
                        <button onClick={toggleGrid} className="w-full flex items-center gap-2 px-3 py-2 text-zinc-700 hover:bg-zinc-100 rounded-md transition-colors">
                            <Grid size={14} className={isGridMode ? "text-blue-500" : ""} />
                            <span>Grid {isGridMode ? "On" : "Off"}</span>
                        </button>
                        <button onClick={toggleSnap} className="w-full flex items-center gap-2 px-3 py-2 text-zinc-700 hover:bg-zinc-100 rounded-md transition-colors">
                            <Magnet size={14} className={isSnapMode ? "text-blue-500" : ""} />
                            <span>Snap {isSnapMode ? "On" : "Off"}</span>
                        </button>
                    </div>

                    {/* Section: View */}
                    <div className="p-1 border-b border-zinc-100">
                        <div className="px-3 py-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">View</div>
                        <div className="flex items-center gap-1 px-1">
                            <button onClick={() => editor.zoomIn()} className="flex-1 flex items-center justify-center gap-1 p-1.5 hover:bg-zinc-100 rounded text-zinc-700 transition-colors" title="Zoom In"><ZoomIn size={14} /></button>
                            <button onClick={() => editor.zoomOut()} className="flex-1 flex items-center justify-center gap-1 p-1.5 hover:bg-zinc-100 rounded text-zinc-700 transition-colors" title="Zoom Out"><ZoomOut size={14} /></button>
                            <button onClick={() => editor.resetZoom()} className="flex-1 flex items-center justify-center gap-1 p-1.5 hover:bg-zinc-100 rounded text-zinc-700 transition-colors" title="Reset Zoom"><Maximize size={14} /></button>
                            <button onClick={() => editor.zoomToFit()} className="flex-1 flex items-center justify-center gap-1 p-1.5 hover:bg-zinc-100 rounded text-zinc-700 transition-colors" title="Zoom to Fit"><Scan size={14} /></button>
                        </div>
                    </div>

                    {/* Section: Edit */}
                    <div className="p-1">
                        <div className="px-3 py-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Edit</div>
                        <button onClick={() => { editor.selectAll(); setIsMenuOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-zinc-700 hover:bg-zinc-100 rounded-md transition-colors">
                            <CheckSquare size={14} /> Select All
                        </button>
                        <button onClick={() => { editor.duplicateShapes(editor.getSelectedShapeIds()); setIsMenuOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-zinc-700 hover:bg-zinc-100 rounded-md transition-colors">
                            <Copy size={14} /> Duplicate
                        </button>
                        <button onClick={() => { editor.deleteShapes(editor.getSelectedShapeIds()); setIsMenuOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded-md transition-colors">
                            <Trash2 size={14} /> Delete
                        </button>
                    </div>

                </div>
            )}
        </div>
    );
}
