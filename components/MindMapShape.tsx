/* eslint-disable react-hooks/rules-of-hooks */
"use client";

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    BaseBoxShapeUtil, HTMLContainer, useIsEditing, T,
    TLBaseShape, useEditor,
} from 'tldraw';
import { Trash2, Plus, GitFork, Palette, ArrowRight, ArrowDown } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MNode {
    id: string;
    label: string;
    children: MNode[];
}

export type MindMapShape = TLBaseShape<'mindmap', {
    w: number;
    h: number;
    data: string;
    bg?: string;
    dir?: 'h' | 'v';
}>;

interface FlatNode {
    id: string; label: string; depth: number;
    x: number; y: number; w: number; h: number;
    parentId: string | null; isLeaf: boolean;
}

// ─── Layout constants ─────────────────────────────────────────────────────────

const NODE_H = 36;
const LEVEL_W = 240;   // horizontal: x-distance between depth levels
const LEVEL_H = 80;    // vertical:   y-distance between depth levels
const V_GAP = 10;      // horizontal layout: gap between sibling rows
const H_GAP = 14;      // vertical layout:   gap between sibling columns
const MIN_W = 108;
const MAX_W = 200;
const PAD = 28;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function genId() { return Math.random().toString(36).slice(2, 10); }
function estimateW(label: string) { return Math.min(MAX_W, Math.max(MIN_W, label.length * 7.5 + 36)); }

// ── Horizontal layout ─────────────────────────────────────────────────────────

function subtreeH(node: MNode): number {
    if (!node.children.length) return NODE_H;
    const total = node.children.reduce((s, c) => s + subtreeH(c), 0);
    return Math.max(NODE_H, total + (node.children.length - 1) * V_GAP);
}

function computeLayoutH(root: MNode): FlatNode[] {
    const flat: FlatNode[] = [];
    function place(node: MNode, depth: number, top: number, parentId: string | null) {
        const sh = subtreeH(node);
        flat.push({
            id: node.id, label: node.label, depth,
            x: PAD + depth * LEVEL_W,
            y: PAD + top + sh / 2 - NODE_H / 2,
            w: estimateW(node.label), h: NODE_H,
            parentId, isLeaf: node.children.length === 0,
        });
        let childTop = top;
        for (const c of node.children) {
            place(c, depth + 1, childTop, node.id);
            childTop += subtreeH(c) + V_GAP;
        }
    }
    place(root, 0, 0, null);
    return flat;
}

// ── Vertical layout ───────────────────────────────────────────────────────────

function subtreeW(node: MNode): number {
    const w = estimateW(node.label);
    if (!node.children.length) return w;
    const total = node.children.reduce((s, c) => s + subtreeW(c), 0);
    return Math.max(w, total + (node.children.length - 1) * H_GAP);
}

function computeLayoutV(root: MNode): FlatNode[] {
    const flat: FlatNode[] = [];
    function place(node: MNode, depth: number, left: number, parentId: string | null) {
        const sw = subtreeW(node);
        const w = estimateW(node.label);
        flat.push({
            id: node.id, label: node.label, depth,
            x: PAD + left + sw / 2 - w / 2,
            y: PAD + depth * LEVEL_H,
            w, h: NODE_H,
            parentId, isLeaf: node.children.length === 0,
        });
        let childLeft = left;
        for (const c of node.children) {
            place(c, depth + 1, childLeft, node.id);
            childLeft += subtreeW(c) + H_GAP;
        }
    }
    place(root, 0, 0, null);
    return flat;
}

// ── Unified ───────────────────────────────────────────────────────────────────

export function computeLayout(root: MNode, dir: 'h' | 'v' = 'h'): FlatNode[] {
    return dir === 'v' ? computeLayoutV(root) : computeLayoutH(root);
}

export function layoutBounds(flat: FlatNode[]) {
    if (!flat.length) return { w: 600, h: 400 };
    return {
        w: Math.max(...flat.map(n => n.x + n.w)) + PAD,
        h: Math.max(...flat.map(n => n.y + n.h)) + PAD,
    };
}

// Node box style — no separate shadow div; boxShadow handles depth
function nodeStyle(depth: number, isLeaf: boolean, selected: boolean): React.CSSProperties {
    const bg = depth === 0 ? '#eff0f6' : isLeaf ? '#c5ead6' : '#d8e6f8';
    const border = selected ? '#4f6ef7' : depth === 0 ? '#c0c0d8' : isLeaf ? '#7dbfa0' : '#96b8e8';
    return {
        position: 'absolute', boxSizing: 'border-box',
        background: bg, borderRadius: 7,
        border: `${selected ? 2 : 1}px solid ${border}`,
        // Single boxShadow — no separate overlay div needed
        boxShadow: selected
            ? '0 0 0 3px rgba(79,110,247,0.18), 0 2px 6px rgba(0,0,0,0.1)'
            : '0 1px 4px rgba(0,0,0,0.08)',
        color: depth === 0 ? '#1a1a2e' : isLeaf ? '#0d3320' : '#0d1f3c',
        fontSize: 12, fontFamily: 'inherit',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', userSelect: 'none',
        transition: 'border-color 0.12s, box-shadow 0.12s',
        overflow: 'hidden', padding: '0 8px',
    };
}

// ─── Tree mutations ───────────────────────────────────────────────────────────

function addChild(root: MNode, parentId: string, newNode: MNode): MNode {
    if (root.id === parentId) return { ...root, children: [...root.children, newNode] };
    return { ...root, children: root.children.map(c => addChild(c, parentId, newNode)) };
}
function addSibling(root: MNode, id: string, newNode: MNode): MNode {
    if (root.children.some(c => c.id === id)) {
        const idx = root.children.findIndex(c => c.id === id);
        const ch = [...root.children]; ch.splice(idx + 1, 0, newNode);
        return { ...root, children: ch };
    }
    return { ...root, children: root.children.map(c => addSibling(c, id, newNode)) };
}
function deleteNodes(root: MNode, ids: Set<string>): MNode {
    return { ...root, children: root.children.filter(c => !ids.has(c.id)).map(c => deleteNodes(c, ids)) };
}
function updateLabel(root: MNode, id: string, label: string): MNode {
    if (root.id === id) return { ...root, label };
    return { ...root, children: root.children.map(c => updateLabel(c, id, label)) };
}

// ─── Default map ──────────────────────────────────────────────────────────────

export const DEFAULT_MINDMAP: MNode = {
    id: 'root', label: 'Central Idea',
    children: [
        { id: 'n1', label: 'Topic 1', children: [
            { id: 'n1a', label: 'Subtopic A', children: [] },
            { id: 'n1b', label: 'Subtopic B', children: [] },
            { id: 'n1c', label: 'Subtopic C', children: [] },
        ]},
        { id: 'n2', label: 'Topic 2', children: [
            { id: 'n2a', label: 'Subtopic D', children: [] },
            { id: 'n2b', label: 'Subtopic E', children: [] },
        ]},
        { id: 'n3', label: 'Topic 3', children: [
            { id: 'n3a', label: 'Subtopic F', children: [] },
        ]},
    ],
};

// ─── Background palette ───────────────────────────────────────────────────────

const BG_COLORS = [
    { label: 'None',        value: 'transparent',                          check: 'transparent' },
    { label: 'White',       value: '#ffffff',                              check: '#ffffff' },
    { label: 'Soft gray',   value: '#f4f4f6',                              check: '#f4f4f6' },
    { label: 'Blue',        value: '#e8f0fe',                              check: '#e8f0fe' },
    { label: 'Yellow',      value: '#fef9c3',                              check: '#fef9c3' },
    { label: 'Green',       value: '#d1fae5',                              check: '#d1fae5' },
    { label: 'Pink',        value: '#fce7f3',                              check: '#fce7f3' },
];

// ─── Content component ────────────────────────────────────────────────────────

function MindMapContent({
    shapeId, data, w, h, bg, dir, isEditing, onUpdate, onBgChange, onDirChange,
}: {
    shapeId: string; data: string; w: number; h: number; bg: string; dir: 'h' | 'v';
    isEditing: boolean;
    onUpdate: (data: string, w: number, h: number) => void;
    onBgChange: (bg: string) => void;
    onDirChange: (dir: 'h' | 'v') => void;
}) {
    const [root, setRoot] = useState<MNode>(() => { try { return JSON.parse(data); } catch { return DEFAULT_MINDMAP; } });
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editValue, setEditValue] = useState('');
    const [showBgPicker, setShowBgPicker] = useState(false);

    // Sync data from shape props when changed externally
    const prevData = useRef(data);
    useEffect(() => {
        if (data !== prevData.current) {
            prevData.current = data;
            try { setRoot(JSON.parse(data)); } catch {}
        }
    }, [data]);

    const flat = computeLayout(root, dir);

    // ── Persist ───────────────────────────────────────────────────────────────
    const commit = useCallback((newRoot: MNode) => {
        const b = layoutBounds(computeLayout(newRoot, dir));
        const newData = JSON.stringify(newRoot);
        prevData.current = newData;
        onUpdate(newData, b.w, b.h);
    }, [onUpdate, dir]);

    // ── Selection ─────────────────────────────────────────────────────────────
    const handleNodeClick = (e: React.MouseEvent, id: string) => {
        if (!isEditing) return;
        e.stopPropagation();
        setShowBgPicker(false);
        if (e.shiftKey) {
            setSelectedIds(prev => {
                const next = new Set(prev);
                next.has(id) ? next.delete(id) : next.add(id);
                return next;
            });
        } else {
            setSelectedIds(new Set([id]));
        }
    };

    const handleBgClick = (e: React.MouseEvent) => {
        if (!isEditing) return;
        e.stopPropagation();
        setSelectedIds(new Set());
        setShowBgPicker(false);
        if (editingId) commitEdit();
    };

    // ── Edit ──────────────────────────────────────────────────────────────────
    const startEdit = useCallback((id: string, label: string) => {
        setEditingId(id); setEditValue(label); setSelectedIds(new Set([id]));
    }, []);

    const commitEdit = useCallback(() => {
        if (editingId && editValue.trim()) {
            const nr = updateLabel(root, editingId, editValue.trim());
            setRoot(nr); commit(nr);
        }
        setEditingId(null);
    }, [root, editingId, editValue, commit]);

    // ── Node ops ──────────────────────────────────────────────────────────────
    const doAddChild = useCallback((parentId: string) => {
        const nn: MNode = { id: genId(), label: 'New Node', children: [] };
        const nr = addChild(root, parentId, nn);
        setRoot(nr); commit(nr);
        setTimeout(() => { setSelectedIds(new Set([nn.id])); startEdit(nn.id, 'New Node'); }, 30);
    }, [root, commit, startEdit]);

    const doAddSibling = useCallback((id: string) => {
        const nn: MNode = { id: genId(), label: 'New Node', children: [] };
        const nr = addSibling(root, id, nn);
        setRoot(nr); commit(nr);
        setTimeout(() => { setSelectedIds(new Set([nn.id])); startEdit(nn.id, 'New Node'); }, 30);
    }, [root, commit, startEdit]);

    const doDelete = useCallback((ids: Set<string>) => {
        const filtered = new Set([...ids].filter(id => id !== 'root'));
        if (!filtered.size) return;
        const nr = deleteNodes(root, filtered);
        setRoot(nr); commit(nr); setSelectedIds(new Set());
    }, [root, commit]);

    // ── Keyboard: selected state (Tab/Enter/Delete) ───────────────────────────
    useEffect(() => {
        if (!isEditing || editingId) return; // only when edit mode but NOT editing a label
        const handler = (e: KeyboardEvent) => {
            if (!selectedIds.size) return;
            const last = [...selectedIds].at(-1)!;
            if (e.key === 'Tab') {
                e.preventDefault(); e.stopPropagation();
                doAddChild(last);
            } else if (e.key === 'Enter') {
                e.preventDefault(); e.stopPropagation();
                if (last !== 'root') doAddSibling(last);
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                e.stopPropagation();
                doDelete(selectedIds);
            }
        };
        window.addEventListener('keydown', handler, true);
        return () => window.removeEventListener('keydown', handler, true);
    }, [isEditing, editingId, selectedIds, doAddChild, doAddSibling, doDelete]);

    // ── Keyboard: label editing (Tab/Enter/Escape) ────────────────────────────
    const onEditKeyDown = (e: React.KeyboardEvent, nodeId: string) => {
        if (e.key === 'Escape') { setEditingId(null); return; }
        if (e.key === 'Enter') {
            e.preventDefault(); commitEdit();
            if (nodeId !== 'root') setTimeout(() => doAddSibling(nodeId), 30);
            return;
        }
        if (e.key === 'Tab') {
            e.preventDefault(); commitEdit();
            setTimeout(() => doAddChild(nodeId), 30);
        }
    };

    // ── Connector path ────────────────────────────────────────────────────────
    const connPath = (p: FlatNode, c: FlatNode) => {
        if (dir === 'v') {
            // top-down: from bottom-center of parent to top-center of child
            const x1 = p.x + p.w / 2, y1 = p.y + NODE_H;
            const x2 = c.x + c.w / 2, y2 = c.y;
            const my = (y1 + y2) / 2;
            return `M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}`;
        }
        // left-right: from right-center of parent to left-center of child
        const x1 = p.x + p.w, y1 = p.y + NODE_H / 2;
        const x2 = c.x,       y2 = c.y + NODE_H / 2;
        const mx = (x1 + x2) / 2;
        return `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
    };

    const bounds = layoutBounds(flat);
    const singleSelected = selectedIds.size === 1 ? [...selectedIds][0] : null;

    return (
        <div
            style={{ width: bounds.w, height: bounds.h, position: 'relative', minWidth: w, minHeight: h }}
            onPointerDown={e => { if (isEditing) e.stopPropagation(); }}
            onClick={handleBgClick}
        >
            {/* Background — transparent by default, set by bg prop */}
            <div style={{ position: 'absolute', inset: 0, background: bg, borderRadius: 4 }} />

            {/* Connectors */}
            <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                {flat.map(n => {
                    if (!n.parentId) return null;
                    const p = flat.find(f => f.id === n.parentId);
                    if (!p) return null;
                    return <path key={`e-${n.id}`} d={connPath(p, n)} fill="none" stroke="#a8b8d0" strokeWidth={1.5} strokeLinecap="round" />;
                })}
            </svg>

            {/* Nodes — no shadow div; boxShadow in nodeStyle handles depth */}
            {flat.map(n => {
                const selected = selectedIds.has(n.id);
                const isEditingThis = editingId === n.id;
                return (
                    <div key={n.id}>
                        <div
                            style={{ ...nodeStyle(n.depth, n.isLeaf, selected), left: n.x, top: n.y, width: n.w, height: n.h, cursor: isEditing ? 'pointer' : 'default' }}
                            onClick={e => handleNodeClick(e, n.id)}
                            onDoubleClick={e => { if (!isEditing) return; e.stopPropagation(); startEdit(n.id, n.label); }}
                        >
                            {isEditingThis ? (
                                <input
                                    autoFocus
                                    value={editValue}
                                    onChange={e => setEditValue(e.target.value)}
                                    onBlur={commitEdit}
                                    onKeyDown={e => onEditKeyDown(e, n.id)}
                                    onClick={e => e.stopPropagation()}
                                    style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', fontSize: 12, fontFamily: 'inherit', textAlign: 'center', color: 'inherit', padding: '0 4px' }}
                                />
                            ) : (
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%', textAlign: 'center' }}>
                                    {n.label}
                                </span>
                            )}
                        </div>

                        {/* Quick-add child (+) button — right of node (H) or below (V) */}
                        {isEditing && selected && !isEditingThis && (
                            <button
                                onClick={e => { e.stopPropagation(); doAddChild(n.id); }}
                                style={{
                                    position: 'absolute',
                                    left: dir === 'v' ? n.x + n.w / 2 - 9  : n.x + n.w + 6,
                                    top:  dir === 'v' ? n.y + n.h + 6       : n.y + n.h / 2 - 9,
                                    width: 18, height: 18, borderRadius: '50%',
                                    background: '#4f6ef7', border: 'none', color: 'white',
                                    fontSize: 14, lineHeight: 1, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    boxShadow: '0 1px 4px rgba(79,110,247,0.4)', padding: 0, zIndex: 10,
                                }}
                            >+</button>
                        )}
                    </div>
                );
            })}

            {/* ── Single-node action bar ── */}
            {isEditing && singleSelected && !editingId && (
                <div
                    style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(8px)', border: '1px solid #e0e0e8', borderRadius: 999, padding: '4px 10px', boxShadow: '0 2px 8px rgba(0,0,0,0.12)', whiteSpace: 'nowrap', zIndex: 20, fontSize: 11 }}
                    onClick={e => e.stopPropagation()}
                >
                    <ActionBtn onClick={() => doAddChild(singleSelected)} icon={<Plus size={11} />} label="Child" color="#4f6ef7" />
                    {singleSelected !== 'root' && <>
                        <Sep />
                        <ActionBtn onClick={() => doAddSibling(singleSelected)} icon={<GitFork size={11} />} label="Sibling" />
                        <Sep />
                        <ActionBtn onClick={() => { const n = flat.find(f => f.id === singleSelected); if (n) startEdit(n.id, n.label); }} label="Edit" />
                        <Sep />
                        <ActionBtn onClick={() => doDelete(new Set([singleSelected]))} icon={<Trash2 size={11} />} label="Delete" color="#ef4444" />
                    </>}
                </div>
            )}

            {/* ── Multi-select action bar ── */}
            {isEditing && selectedIds.size > 1 && !editingId && (
                <div
                    style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(8px)', border: '1px solid #e0e0e8', borderRadius: 999, padding: '4px 10px', boxShadow: '0 2px 8px rgba(0,0,0,0.12)', whiteSpace: 'nowrap', zIndex: 20, fontSize: 11 }}
                    onClick={e => e.stopPropagation()}
                >
                    <span style={{ color: '#6b7280', marginRight: 4 }}>{selectedIds.size} selected</span>
                    <Sep />
                    <ActionBtn onClick={() => doDelete(selectedIds)} icon={<Trash2 size={11} />} label="Delete all" color="#ef4444" />
                </div>
            )}

            {/* ── Background color picker ── */}
            {isEditing && (
                <div
                    style={{ position: 'absolute', bottom: 10, left: 10, zIndex: 20 }}
                    onClick={e => e.stopPropagation()}
                >
                    <button
                        onClick={() => setShowBgPicker(v => !v)}
                        title="Background color"
                        style={{
                            display: 'flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', borderRadius: 999, fontSize: 10,
                            background: 'rgba(255,255,255,0.9)', border: '1px solid #e0e0e8',
                            cursor: 'pointer', color: '#6b7280', boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                        }}
                    >
                        <Palette size={11} />
                        <span
                            style={{
                                width: 10, height: 10, borderRadius: 3, border: '1px solid #ccc',
                                background: bg === 'transparent' ? 'linear-gradient(135deg, #fff 45%, #f00 45%, #f00 55%, #fff 55%)' : bg,
                                display: 'inline-block', flexShrink: 0,
                            }}
                        />
                    </button>

                    {showBgPicker && (
                        <div style={{ position: 'absolute', bottom: 28, left: 0, display: 'flex', gap: 4, background: 'rgba(255,255,255,0.97)', border: '1px solid #e0e0e8', borderRadius: 8, padding: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}>
                            {BG_COLORS.map(c => (
                                <button
                                    key={c.value}
                                    title={c.label}
                                    onClick={() => { onBgChange(c.value); setShowBgPicker(false); }}
                                    style={{
                                        width: 20, height: 20, borderRadius: 4, cursor: 'pointer', padding: 0,
                                        border: bg === c.value ? '2px solid #4f6ef7' : '1px solid #ccc',
                                        background: c.value === 'transparent'
                                            ? 'linear-gradient(135deg, #fff 45%, #f00 45%, #f00 55%, #fff 55%)'
                                            : c.value,
                                        boxShadow: bg === c.value ? '0 0 0 1px #4f6ef7' : 'none',
                                        flexShrink: 0,
                                    }}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ── Direction toggle ── */}
            {isEditing && (
                <div
                    style={{ position: 'absolute', bottom: 10, right: 10, zIndex: 20, display: 'flex', gap: 3 }}
                    onClick={e => e.stopPropagation()}
                >
                    <button
                        title="Horizontal layout"
                        onClick={() => onDirChange('h')}
                        style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '3px 8px', borderRadius: 999, fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', background: dir === 'h' ? '#4f6ef7' : 'rgba(255,255,255,0.9)', color: dir === 'h' ? '#fff' : '#6b7280', border: `1px solid ${dir === 'h' ? '#4f6ef7' : '#e0e0e8'}`, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}
                    >
                        <ArrowRight size={11} /> H
                    </button>
                    <button
                        title="Vertical layout"
                        onClick={() => onDirChange('v')}
                        style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '3px 8px', borderRadius: 999, fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', background: dir === 'v' ? '#4f6ef7' : 'rgba(255,255,255,0.9)', color: dir === 'v' ? '#fff' : '#6b7280', border: `1px solid ${dir === 'v' ? '#4f6ef7' : '#e0e0e8'}`, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}
                    >
                        <ArrowDown size={11} /> V
                    </button>
                </div>
            )}
        </div>
    );
}

function ActionBtn({ onClick, icon, label, color = '#374151' }: { onClick: () => void; icon?: React.ReactNode; label: string; color?: string }) {
    return (
        <button
            onPointerDown={e => e.stopPropagation()}
            onClick={e => { e.stopPropagation(); onClick(); }}
            style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '2px 6px', borderRadius: 999, border: 'none', background: 'transparent', color, cursor: 'pointer', fontSize: 11, fontFamily: 'inherit' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#f3f4f6')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
            {icon}{label}
        </button>
    );
}

function Sep() { return <div style={{ width: 1, height: 14, background: '#e5e7eb' }} />; }

// ─── TLDraw Shape Util ────────────────────────────────────────────────────────

export class MindMapShapeUtil extends BaseBoxShapeUtil<MindMapShape> {
    static override type = 'mindmap' as const;
    static override props = {
        w: T.number,
        h: T.number,
        data: T.string,
        bg: T.optional(T.string),
        dir: T.optional(T.literalEnum('h', 'v')),
    };

    override getDefaultProps(): MindMapShape['props'] {
        const b = layoutBounds(computeLayout(DEFAULT_MINDMAP, 'h'));
        return { w: b.w, h: b.h, data: JSON.stringify(DEFAULT_MINDMAP), bg: 'transparent', dir: 'h' };
    }

    override canEdit() { return true; }
    override canResize() { return true; }
    override isAspectRatioLocked() { return true; }

    override component(shape: MindMapShape) {
        const isEditing = useIsEditing(shape.id);
        const editor = useEditor();

        const handleUpdate = useCallback((data: string, w: number, h: number) => {
            editor.updateShape<MindMapShape>({ id: shape.id, type: 'mindmap', props: { data, w, h } });
        }, [editor, shape.id]);

        const handleBgChange = useCallback((bg: string) => {
            editor.updateShape<MindMapShape>({ id: shape.id, type: 'mindmap', props: { bg } });
        }, [editor, shape.id]);

        const handleDirChange = useCallback((dir: 'h' | 'v') => {
            const b = layoutBounds(computeLayout(JSON.parse(shape.props.data), dir));
            editor.updateShape<MindMapShape>({ id: shape.id, type: 'mindmap', props: { dir, w: b.w, h: b.h } });
        }, [editor, shape.id, shape.props.data]);

        const naturalBounds = layoutBounds(computeLayout(
            (() => { try { return JSON.parse(shape.props.data); } catch { return DEFAULT_MINDMAP; } })(),
            shape.props.dir ?? 'h'
        ));
        const scaleX = shape.props.w / naturalBounds.w;
        const scaleY = shape.props.h / naturalBounds.h;
        const scale = Math.min(scaleX, scaleY);

        return (
            <HTMLContainer id={shape.id} style={{ pointerEvents: isEditing ? 'all' : 'none', overflow: 'hidden', width: shape.props.w, height: shape.props.h }}>
                <div style={{
                    transformOrigin: '0 0',
                    transform: `scale(${scale})`,
                    width: naturalBounds.w,
                    height: naturalBounds.h,
                }}>
                    <MindMapContent
                        shapeId={shape.id}
                        data={shape.props.data}
                        w={naturalBounds.w}
                        h={naturalBounds.h}
                        bg={shape.props.bg ?? 'transparent'}
                        dir={shape.props.dir ?? 'h'}
                        isEditing={isEditing}
                        onUpdate={handleUpdate}
                        onBgChange={handleBgChange}
                        onDirChange={handleDirChange}
                    />
                </div>
            </HTMLContainer>
        );
    }

    override indicator(shape: MindMapShape) {
        return <rect width={shape.props.w} height={shape.props.h} rx={4} />;
    }

    override toSvg() { return null as any; }
}
