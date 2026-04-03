"use client";

import { useEditor, useValue, TLShapeId, TLShape, TLShapePartial } from 'tldraw';
import { Layers, ChevronRight, ChevronDown, Eye, EyeOff, Lock, Unlock, Star, Ghost, Trash2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import clsx from 'clsx';

// Tree node interface
interface LayerNode {
    shape: TLShape;
    children: LayerNode[];
    depth: number;
}

export default function LayersPanel({ isSidebarOpen = true, sidebarWidth = 256 }: { isSidebarOpen?: boolean; sidebarWidth?: number }) {
    const editor = useEditor();

    // Track expanded groups
    const [expandedIds, setExpandedIds] = useState<Set<TLShapeId>>(new Set());
    const [isPanelOpen, setIsPanelOpen] = useState(true);

    // Drag tracking states
    const [draggingShapeId, setDraggingShapeId] = useState<string | null>(null);
    const [hoveredShapeId, setHoveredShapeId] = useState<string | null>(null);

    // Global pointer up listener to handle drops anywhere
    useEffect(() => {
        const handlePointerUp = () => {
            if (draggingShapeId && hoveredShapeId && draggingShapeId !== hoveredShapeId) {
                const draggedShape = editor.getShape(draggingShapeId as TLShapeId);
                const targetShape = editor.getShape(hoveredShapeId as TLShapeId);
                if (draggedShape && targetShape && draggedShape.parentId === targetShape.parentId) {
                    editor.updateShapes([
                        { id: draggedShape.id, type: draggedShape.type, index: targetShape.index },
                        { id: targetShape.id, type: targetShape.type, index: draggedShape.index }
                    ]);
                }
            }
            setDraggingShapeId(null);
            setHoveredShapeId(null);
        };
        window.addEventListener('pointerup', handlePointerUp);
        return () => window.removeEventListener('pointerup', handlePointerUp);
    }, [draggingShapeId, hoveredShapeId, editor]);

    const toggleExpand = (id: TLShapeId) => {
        const newSet = new Set(expandedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setExpandedIds(newSet);
    };

    // Subscribe to shapes and build tree
    const shapeTree = useValue('layerTree', () => {
        if (!editor) return [];
        const shapes = editor.getCurrentPageShapes();

        // Map using string keys to avoid union type complexity
        const parentMap = new Map<string, TLShape[]>();

        shapes.forEach(shape => {
            const parentId = (shape.parentId === editor.getCurrentPageId()) ? 'page' : shape.parentId;
            if (!parentMap.has(parentId)) parentMap.set(parentId, []);
            parentMap.get(parentId)!.push(shape);
        });

        // Sort function (z-index reverse)
        const sortShapes = (a: TLShape, b: TLShape) => b.index.localeCompare(a.index);

        // Recursive build
        const buildTree = (parentId: string, depth: number): LayerNode[] => {
            const children = parentMap.get(parentId) || [];
            return children.sort(sortShapes).map(shape => ({
                shape,
                depth,
                children: buildTree(shape.id, depth + 1)
            }));
        };

        return buildTree('page', 0);
    }, [editor]);

    const selectedShapeIds = useValue('selected', () => {
        if (!editor) return new Set();
        return new Set(editor.getSelectedShapeIds());
    }, [editor]);

    if (!editor) return null;

    // Recursive renderer
    const renderNode = (node: LayerNode) => {
        const { shape, children, depth } = node;
        const isSelected = selectedShapeIds.has(shape.id);
        const isGroup = shape.type === 'group';
        const isExpanded = expandedIds.has(shape.id);

        // Meta properties (Platinum/Ghost)
        const isPlatinum = (shape.meta as any)?.isPlatinum;
        const isGhost = (shape.meta as any)?.isGhost;

        // Check "Hidden" status via opacity (since Tldraw shapes don't support isHidden)
        // We consider it hidden if opacity is specifically 0
        const isHidden = shape.opacity === 0;

        // Drag tracking values
        const isDragOver = hoveredShapeId === shape.id;
        const isBeingDragged = draggingShapeId === shape.id;

        return (
            <div key={shape.id}>
                <div
                    onPointerDown={(e) => {
                        e.stopPropagation();
                        try {
                            // Release capture to allow pointerenter events to fire on sibling elements while dragging
                            (e.target as Element).releasePointerCapture(e.pointerId);
                        } catch (err) {}
                        setDraggingShapeId(shape.id);
                    }}
                    onPointerEnter={() => {
                        if (draggingShapeId && draggingShapeId !== shape.id) {
                            setHoveredShapeId(shape.id);
                        }
                    }}
                    onPointerLeave={() => {
                        if (hoveredShapeId === shape.id) {
                            setHoveredShapeId(null);
                        }
                    }}
                    className={clsx(
                        "flex items-center gap-1 px-2 py-1.5 text-xs transition-all group select-none relative",
                        isSelected ? "bg-blue-50" : "hover:bg-zinc-50",
                        isDragOver && "bg-blue-100 ring-1 ring-blue-400 scale-[1.02] z-10 shadow-sm rounded-sm",
                        isBeingDragged && "opacity-40"
                    )}
                    style={{ paddingLeft: `${depth * 12 + 8}px` }}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (e.shiftKey) {
                            const newSet = new Set(selectedShapeIds);
                            if (isSelected) newSet.delete(shape.id);
                            else newSet.add(shape.id);
                            editor.setSelectedShapes(Array.from(newSet) as TLShapeId[]);
                        } else {
                            editor.select(shape.id);
                        }
                    }}
                >
                    {/* Expand/Collapse for Groups */}
                    {isGroup ? (
                        <button
                            onClick={(e) => { e.stopPropagation(); toggleExpand(shape.id); }}
                            className="p-0.5 hover:bg-zinc-200 rounded text-zinc-500"
                        >
                            {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                        </button>
                    ) : (
                        <div className="w-3.5" /> // Spacer
                    )}

                    {/* Platinum Badge or Type Icon */}
                    {isPlatinum ? (
                        <Star size={12} className="text-yellow-500 fill-yellow-500" />
                    ) : (
                        <div className={clsx("w-1.5 h-1.5 rounded-full", isSelected ? "bg-blue-500" : "bg-zinc-300")} />
                    )}

                    {/* Name */}
                    <span className={clsx("flex-1 truncate mx-2", isPlatinum && "font-semibold text-zinc-900", isGhost && "opacity-50 italic")}>
                        {/* @ts-ignore */}
                        {shape.props?.name || shape.props?.text?.substring(0, 15) || shape.type}
                    </span>

                    {/* Quick Actions (Visible on Hover or Selected) */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {/* Ghost Toggle */}
                        <button
                            title="Toggle Ghost Mode (Half Layer)"
                            onClick={(e) => {
                                e.stopPropagation();
                                const update: TLShapePartial = {
                                    id: shape.id,
                                    type: shape.type,
                                    opacity: isGhost ? 1 : 0.3,
                                    meta: { ...shape.meta, isGhost: !isGhost }
                                };
                                editor.updateShape(update);
                            }}
                            className={clsx("p-1 rounded hover:bg-zinc-200", isGhost ? "text-purple-500" : "text-zinc-400")}
                        >
                            <Ghost size={12} />
                        </button>

                        {/* Lock/Platinum Toggle */}
                        <button
                            title={isPlatinum ? "Unlock Platinum" : "Lock Layer"}
                            onClick={(e) => {
                                e.stopPropagation();
                                const newLocked = !shape.isLocked;
                                
                                // Internal API requires specific lock toggling when dealing with immutable bounds
                                editor.toggleLock([shape.id]);
                                
                                // Un-platinum if unlocking
                                if (!newLocked && isPlatinum) {
                                    editor.updateShape({
                                        id: shape.id,
                                        type: shape.type,
                                        meta: { ...shape.meta, isPlatinum: false }
                                    });
                                }
                            }}
                            className={clsx("p-1 rounded hover:bg-zinc-200", shape.isLocked || isPlatinum ? "text-red-500" : "text-zinc-400")}
                        >
                            {shape.isLocked ? <Lock size={12} /> : <Unlock size={12} />}
                        </button>

                        {/* Visibility Toggle */}
                        <button
                            title="Toggle Visibility"
                            onClick={(e) => {
                                e.stopPropagation();
                                const update: TLShapePartial = {
                                    id: shape.id,
                                    type: shape.type,
                                    opacity: isHidden ? 1 : 0
                                };
                                editor.updateShape(update);
                            }}
                            className={clsx("p-1 rounded hover:bg-zinc-200", isHidden ? "text-zinc-300" : "text-zinc-500")}
                        >
                            {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>

                        {/* Delete Toggle */}
                        <button
                            title="Delete Layer"
                            onClick={(e) => {
                                e.stopPropagation();
                                editor.deleteShape(shape.id);
                            }}
                            className="p-1 rounded hover:bg-red-50 text-zinc-400 hover:text-red-500 transition-colors"
                        >
                            <Trash2 size={12} />
                        </button>
                    </div>
                </div>

                {/* Render Children (if expanded) */}
                {isGroup && isExpanded && (
                    <div className="border-l border-zinc-100 ml-3">
                        {children.map(child => renderNode(child))}
                    </div>
                )}
            </div>
        );
    };

    // Dynamic positioning based on sidebar state
    // When sidebar is OPEN, panel sits at sidebarWidth + margin
    // When sidebar is CLOSED, panel sits at 1rem (16px)
    return (
        <div
            className={clsx(
                "responsive-layers absolute top-16 bg-white/90 backdrop-blur border border-zinc-200 rounded-lg shadow-sm z-[2000] pointer-events-auto transition-all duration-300 ease-in-out flex flex-col",
                isPanelOpen ? "w-64 max-h-[60vh] overflow-hidden" : "w-10 h-10 items-center justify-center cursor-pointer hover:bg-zinc-50"
            )}
            style={{ left: isSidebarOpen ? `${sidebarWidth + 16}px` : '1rem' }}
            onClick={() => !isPanelOpen && setIsPanelOpen(true)}
            title={!isPanelOpen ? "Show Layers" : undefined}
        >
            {!isPanelOpen ? (
                <Layers size={16} className="text-zinc-600" />
            ) : (
                <>
                    <div className="p-3 flex-none border-b border-zinc-100 font-medium text-xs text-zinc-500 uppercase flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Layers size={14} /> Layers
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="bg-zinc-100 px-1.5 py-0.5 rounded text-[10px]">{shapeTree.length} items</span>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsPanelOpen(false); }}
                                className="p-1 hover:bg-zinc-200 rounded text-zinc-500 transition-colors"
                            >
                                <ChevronDown size={14} />
                            </button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-1 space-y-0.5">
                        {shapeTree.length === 0 ? (
                            <div className="p-4 text-center text-xs text-zinc-400">Canvas is empty</div>
                        ) : (
                            shapeTree.map(node => renderNode(node))
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
