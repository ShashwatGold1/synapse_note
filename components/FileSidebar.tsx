"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { Loader2, Plus, RefreshCw, FolderOpen, HardDrive, Trash2, StickyNote, ChevronRight, ChevronDown, Folder, MoreVertical, Edit2, Copy as DuplicateIcon, PanelLeftClose, Share2, LogIn, LogOut } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import GoogleDriveLoadButton from "./GoogleDriveLoadButton";
import { useEditor, useValue, PageRecordType } from "tldraw";
import clsx from 'clsx';
import { SyncStatusIcon } from "./icons/SyncStatusIcon";
import { useDriveSync } from "../hooks/useDriveSync";
import { cleanSnapshot } from "./snapshot-utils";

interface DriveFile {
    id: string;
    name: string;
    createdTime: string;
}

interface FileSidebarProps {
    roomId: string;
    isOpen?: boolean;
    onLoadStart?: () => void;
    onLoadEnd?: () => void;
    width?: number;
    setWidth?: (w: number) => void;
}

export default function FileSidebar({ roomId, isOpen = true, onLoadStart, onLoadEnd, width = 256, setWidth }: FileSidebarProps) {
    const { data: session }: any = useSession();
    const editor = useEditor();

    // Use Drive Sync Hook
    const { saveFile, isSaving, tokenExpired } = useDriveSync({ session, roomId, editor });

    // Track active page reactively
    const currentPageId = useValue('currentPageId', () => {
        if (!editor) return null;
        return editor.getCurrentPageId();
    }, [editor]);

    // Track pages
    const pages = useValue('pages', () => {
        if (!editor) return [];
        return editor.getPages().sort((a, b) => a.index.localeCompare(b.index));
    }, [editor]);

    const [fileList, setFileList] = useState<DriveFile[]>(() => {
        if (typeof window !== 'undefined') {
            const cached = sessionStorage.getItem('synapse-file-list');
            if (cached) return JSON.parse(cached);
        }
        return [];
    });
    const [isLoading, setIsLoading] = useState(false);
    const [openingFileId, setOpeningFileId] = useState<string | null>(null);
    const [error, setError] = useState("");

    // Persistent Active File
    const [activeFileId, setActiveFileId] = useState<string | null>(null);

    // Sync Status (Dirty Check)
    const [isDirty, setIsDirty] = useState(false);
    const suppressionRef = useRef(false);
    const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Context Menu & Rename State
    const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
    const [renamingId, setRenamingId] = useState<string | null>(null);
    const [renameValue, setRenameValue] = useState("");

    // Click outside to close Project menu
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const target = event.target as HTMLElement;
            if (target && !target.closest('.context-menu-container') && !target.closest('.context-menu-trigger')) {
                setMenuOpenId(null);
            }
        }
        if (menuOpenId) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [menuOpenId]);

    const contentCacheRef = useRef<Record<string, any>>({});

    // Resizing State
    const [isResizing, setIsResizing] = useState(false);
    const [isMobileViewport, setIsMobileViewport] = useState(false);
    const sidebarRef = useRef<HTMLDivElement>(null);

    // Initial load
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('synapse-active-file-id');
            if (stored) setActiveFileId(stored);
        }
    }, []);

    useEffect(() => {
        const updateViewportMode = () => {
            setIsMobileViewport(window.innerWidth < 768);
        };

        updateViewportMode();
        window.addEventListener('resize', updateViewportMode);
        return () => window.removeEventListener('resize', updateViewportMode);
    }, []);

    useEffect(() => {
        if (activeFileId) {
            localStorage.setItem('synapse-active-file-id', activeFileId);
        } else {
            localStorage.removeItem('synapse-active-file-id');
        }
    }, [activeFileId]);

    useEffect(() => {
        if (session?.accessToken) {
            fetchFiles();
        }
    }, [session]);

    // Resize Handler
    useEffect(() => {
        if (!isResizing || !setWidth || isMobileViewport) return;

        const handleMouseMove = (e: MouseEvent) => {
            const newWidth = Math.max(200, Math.min(600, e.clientX));
            setWidth(newWidth);
        };

        const handleMouseUp = () => {
            setIsResizing(false);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizing, setWidth, isMobileViewport]);

    // Auto-Save / Dirty Listener
    useEffect(() => {
        if (!editor) return;

        const unsubscribe = editor.store.listen((entry) => {
            if (suppressionRef.current) return;

            if (tokenExpired) return;

            const hasContentChange = Object.values(entry.changes).some(records => {
                return Object.values(records as any).some((r: any) =>
                    r.typeName === 'shape' ||
                    r.typeName === 'asset' ||
                    r.typeName === 'page'
                );
            });

            if (hasContentChange) {
                setIsDirty(true);
                if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

                debounceTimerRef.current = setTimeout(async () => {
                    const currentFile = activeFileId ? fileList.find(f => f.id === activeFileId) : null;
                    const name = currentFile?.name || "Untitled Project";

                    // Update memory array immediately so rapid switching returns the actively saved version 
                    if (activeFileId && editor) {
                        contentCacheRef.current[activeFileId] = editor.getSnapshot();
                    }

                    const newId = await saveFile(activeFileId, name);

                    if (newId) {
                        if (typeof newId === 'string' && newId !== activeFileId) {
                            setActiveFileId(newId);
                            fetchFiles();
                        }
                        setIsDirty(false);
                    }
                }, 3000);
            }
        });

        return () => {
            unsubscribe();
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        };
    }, [editor, activeFileId, fileList, saveFile, tokenExpired]);

    const fetchFiles = async () => {
        if (!session?.accessToken) return;
        setIsLoading(true);
        setError("");

        try {
            const FOLDER_NAME = 'Synapse Note';
            const folderQuery = `name = '${FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
            const folderRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(folderQuery)}`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });
            const folderData = await folderRes.json();
            const folderId = folderData.files?.[0]?.id;

            if (!folderId) {
                setFileList([]);
                return;
            }

            const fileQuery = `'${folderId}' in parents and mimeType = 'application/json' and trashed = false`;
            const listRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(fileQuery)}&orderBy=modifiedTime desc&fields=files(id, name, createdTime)`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });

            const listData = await listRes.json();
            const files = listData.files || [];
            setFileList(files);
            sessionStorage.setItem('synapse-file-list', JSON.stringify(files));

            if (activeFileId && files && !files.find((f: DriveFile) => f.id === activeFileId)) {
                setActiveFileId(null);
            }

            // --- Preload logic ---
            files.forEach((f: DriveFile) => {
                if (!contentCacheRef.current[f.id]) {
                    fetch(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`, {
                        headers: { 'Authorization': `Bearer ${session.accessToken}` }
                    }).then(r => r.json()).then(data => {
                        if (data.payload?.canvas) {
                            contentCacheRef.current[f.id] = typeof data.payload.canvas === 'string'
                                ? JSON.parse(data.payload.canvas)
                                : data.payload.canvas;
                        }
                    }).catch(() => {});
                }
            });

        } catch (e: any) {
            console.error(e);
            setError("Could not load files");
        } finally {
            setIsLoading(false);
        }
    };

    const loadFile = async (file: DriveFile) => {
        if (openingFileId) return;
        setOpeningFileId(file.id);
        if (onLoadStart) onLoadStart();

        const applySnapshot = (snapshot: any) => {
            suppressionRef.current = true;
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
            try {
                editor.loadSnapshot(cleanSnapshot(snapshot));
            } catch (e) {
                console.error("Snapshot load failed:", e);
                // Fallback attempt
                editor.loadSnapshot(snapshot);
            }
            setIsDirty(false);
            setActiveFileId(file.id);
            setTimeout(() => { suppressionRef.current = false; }, 1000);
        };

        try {
            if (contentCacheRef.current[file.id]) {
                applySnapshot(contentCacheRef.current[file.id]);
                return;
            }

            const res = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });
            const data = await res.json();

            if (data.payload && data.payload.canvas) {
                const snapshot = typeof data.payload.canvas === 'string'
                    ? JSON.parse(data.payload.canvas)
                    : data.payload.canvas;
                contentCacheRef.current[file.id] = snapshot;
                if (editor) applySnapshot(snapshot);
            }
        } catch (e) {
            console.error(e);
            alert("Failed to open file");
        } finally {
            setOpeningFileId(null);
            if (onLoadEnd) onLoadEnd();
        }
    };

    // Features: Rename & Duplicate
    const handleRename = async (file: DriveFile) => {
        if (!renameValue || renameValue === file.name) {
            setRenamingId(null);
            return;
        }

        const newName = renameValue.endsWith('.json') ? renameValue : `${renameValue}.json`;

        try {
            // Optimistic update
            setFileList(prev => prev.map(f => f.id === file.id ? { ...f, name: newName } : f));
            setRenamingId(null);

            await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${session.accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name: newName })
            });

            fetchFiles(); // Refresh to be safe
        } catch (e) {
            console.error("Rename failed", e);
            fetchFiles(); // Revert
        }
    };

    const handleDuplicate = async (file: DriveFile) => {
        setMenuOpenId(null);
        try {
            await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}/copy`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${session.accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name: `Copy of ${file.name}` })
            });
            fetchFiles();
        } catch (e) {
            console.error("Duplicate failed", e);
            alert("Failed to duplicate file");
        }
    };

    const handleDeleteProject = async (file: DriveFile) => {
        setMenuOpenId(null);
        try {
            await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${session.accessToken}`
                }
            });
            if (activeFileId === file.id) {
                setActiveFileId(null);
                if (editor) {
                    editor.loadSnapshot({}); // Clear canvas
                    setIsDirty(false);
                }
            }
            fetchFiles();
        } catch (e) {
            console.error("Delete failed", e);
            alert("Failed to delete file");
        }
    };

    const handleNewProject = () => {
        // Updated Logic: Clear state without reload
        if (isDirty && !confirm("You have unsaved changes. Start new project anyway?")) {
            return;
        }

        if (editor) {
            editor.loadSnapshot({}); // Clear canvas
            setActiveFileId(null);
            setIsDirty(false);
            localStorage.removeItem(`synapse-${roomId || 'demo'}`);
        }
    };

    const handleDeletePage = (pageId: string, pageName: string) => {
        if (!editor) return;
        if (pages.length === 1) {
            // retain project just delete the page in this scenario
            const newPageId = PageRecordType.createId();
            editor.createPage({ name: "Page 1", id: newPageId });
            editor.setCurrentPage(newPageId);
            editor.deletePage(pageId as any);
        } else {
            editor.deletePage(pageId as any);
        }
    };

    const effectiveWidth = isMobileViewport ? '100vw' : `${width}px`;

    if (!isOpen) return null;

    if (!session) return (
        <div
            className="absolute left-0 top-0 h-full bg-white/95 backdrop-blur border-r border-zinc-200 flex flex-col items-center justify-center p-4 text-center z-[3000] max-md:!w-full"
            style={{ width: effectiveWidth }}
        >
            <p className="text-sm text-zinc-500 mb-3">Sign in to access your projects</p>
            <button
                onClick={() => signIn("google").catch(() => {})}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 transition-colors"
            >
                <LogIn size={14} /> Sign in with Google
            </button>
        </div>
    );

    return (
        <div
            ref={sidebarRef}
            className="absolute left-0 top-0 h-full bg-white/95 backdrop-blur border-r border-zinc-200 flex flex-col z-[3000] pointer-events-auto shadow-xl transition-all duration-75 max-md:!w-full"
            style={{ width: effectiveWidth }}
        >

            {/* Main App Header (Moved from Workspace) */}
            <div className="p-3 border-b border-zinc-100 flex flex-col gap-3 bg-white">
                <div className="flex items-center justify-between">
                    <h1 className="font-semibold text-zinc-900 tracking-tight text-sm">Synapse Note</h1>
                    <button
                        onClick={() => window.dispatchEvent(new Event('synapse:close-sidebar'))}
                        className="p-2 md:p-1 hover:bg-zinc-100 active:bg-zinc-200 rounded-md text-zinc-500 transition-colors touch-manipulation"
                        title="Close Sidebar"
                    >
                        <PanelLeftClose size={18} className="md:w-4 md:h-4" />
                    </button>
                </div>
                <div className="flex items-center gap-2">
                    <GoogleDriveLoadButton roomId={roomId} />
                    <button className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 transition-colors shadow-sm">
                        <Share2 size={14} /> Share
                    </button>
                </div>
            </div>

            {/* Projects Section Header */}
            <div className="p-3 border-b border-zinc-100 flex-none bg-zinc-50/50">
                <div className="flex items-center justify-between mb-3">
                    <h2 className="font-semibold flex items-center gap-2 text-sm text-zinc-800">
                        <FolderOpen size={16} className="text-blue-600" /> Projects
                    </h2>
                    <button
                        onClick={fetchFiles}
                        className="p-1.5 hover:bg-zinc-200 rounded-md transition-colors text-zinc-500"
                        title="Refresh List"
                    >
                        <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                    </button>
                </div>
                <button
                    onClick={handleNewProject}
                    className="w-full flex items-center justify-center gap-2 bg-zinc-900 text-white hover:bg-zinc-800 px-3 py-2 rounded-md text-xs font-medium transition-colors shadow-sm"
                >
                    <Plus size={14} /> New Project
                </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {isLoading && fileList.length === 0 ? (
                    <div className="flex justify-center p-4 text-zinc-400">
                        <Loader2 size={20} className="animate-spin" />
                    </div>
                ) : fileList.length === 0 ? (
                    <div className="text-zinc-400 text-xs text-center p-4">
                        No projects found.
                    </div>
                ) : (
                    fileList.map((file) => {
                        const isActive = activeFileId === file.id;
                        const isRenaming = renamingId === file.id;

                        return (
                            <div key={file.id} className="relative group/row">
                                <div
                                    className={clsx(
                                        "w-full text-left px-2 py-2 rounded-md text-xs flex items-center gap-2 transition-all border border-transparent",
                                        isActive ? "bg-blue-50/50 border-blue-100 ring-1 ring-blue-100" : "hover:bg-zinc-100"
                                    )}
                                    onClick={() => {
                                        if (!isRenaming) {
                                            if (isActive) setActiveFileId(null);
                                            else loadFile(file);
                                        }
                                    }}
                                >
                                    {openingFileId === file.id ? (
                                        <Loader2 size={14} className="animate-spin text-blue-500" />
                                    ) : isActive ? (
                                        <ChevronDown size={14} className="text-blue-500" />
                                    ) : (
                                        <ChevronRight size={14} className="text-zinc-400" />
                                    )}

                                    <Folder size={14} className={isActive ? "text-blue-600 fill-blue-100" : "text-zinc-400"} />

                                    <div className="flex-1 min-w-0">
                                        {isRenaming ? (
                                            <input
                                                autoFocus
                                                value={renameValue}
                                                onChange={(e) => setRenameValue(e.target.value)}
                                                onBlur={() => handleRename(file)}
                                                onKeyDown={(e) => e.key === 'Enter' && handleRename(file)}
                                                onClick={(e) => e.stopPropagation()}
                                                className="w-full bg-white border border-blue-300 rounded px-1 py-0.5 text-xs outline-none"
                                            />
                                        ) : (
                                            <div className={clsx("truncate font-medium", isActive ? "text-blue-700" : "text-zinc-700")}>
                                                {file.name.replace('.json', '')}
                                            </div>
                                        )}
                                    </div>

                                    {/* Actions & Status */}
                                    <div className="flex items-center gap-1">
                                        {!isRenaming && (
                                            <button
                                                className={clsx("context-menu-trigger p-1 rounded hover:bg-zinc-200 text-zinc-400 opacity-0 group-hover/row:opacity-100 transition-opacity", menuOpenId === file.id && "opacity-100")}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setMenuOpenId(menuOpenId === file.id ? null : file.id);
                                                }}
                                            >
                                                <MoreVertical size={12} />
                                            </button>
                                        )}

                                        {isActive ? (
                                            <SyncStatusIcon status={isSaving ? 'loading' : isDirty ? 'unsynced' : 'synced'} />
                                        ) : (
                                            <SyncStatusIcon status="synced" />
                                        )}
                                    </div>
                                </div>

                                {/* Context Menu */}
                                {menuOpenId === file.id && (
                                    <div className="context-menu-container absolute right-0 top-8 z-[3001] bg-white border border-zinc-200 rounded-md shadow-lg py-1 w-32 flex flex-col">
                                        <button
                                            className="px-3 py-1.5 text-xs text-left hover:bg-zinc-100 flex items-center gap-2"
                                            onClick={(e) => { e.stopPropagation(); setRenameValue(file.name.replace('.json', '')); setRenamingId(file.id); setMenuOpenId(null); }}
                                        >
                                            <Edit2 size={12} /> Rename
                                        </button>
                                        <button
                                            className="px-3 py-1.5 text-xs text-left hover:bg-zinc-100 flex items-center gap-2"
                                            onClick={(e) => { e.stopPropagation(); handleDuplicate(file); }}
                                        >
                                            <DuplicateIcon size={12} /> Duplicate
                                        </button>
                                        <button
                                            className="px-3 py-1.5 text-xs text-left text-red-600 hover:bg-red-50 flex items-center gap-2"
                                            onClick={(e) => { e.stopPropagation(); handleDeleteProject(file); }}
                                        >
                                            <Trash2 size={12} /> Delete
                                        </button>
                                    </div>
                                )}

                                {/* Pages (Active) */}
                                {isActive && (
                                    <div className="ml-2 pl-3 border-l text-zinc-600 border-indigo-100 mt-1 space-y-0.5">
                                        <div className="text-[10px] font-semibold text-zinc-400 px-2 py-1 uppercase tracking-wider flex items-center justify-between">
                                            <span>Pages</span>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); editor?.createPage({ name: `Page ${pages.length + 1}` }); }}
                                                className="hover:bg-blue-100 p-1 rounded text-blue-600"
                                            >
                                                <Plus size={12} />
                                            </button>
                                        </div>
                                        {pages.map(page => (
                                            <div
                                                key={page.id}
                                                className={clsx("flex items-center group px-2 py-1.5 rounded text-sm cursor-pointer transition-colors", currentPageId === page.id ? "bg-blue-100 text-blue-900 font-medium" : "text-zinc-600 hover:bg-zinc-100")}
                                                onClick={(e) => { e.stopPropagation(); editor?.setCurrentPage(page.id); }}
                                            >
                                                <StickyNote size={12} className={clsx("mr-2", currentPageId === page.id ? "text-blue-600" : "text-zinc-400")} />
                                                <span className="flex-1 truncate text-xs">{page.name}</span>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDeletePage(page.id, page.name); }}
                                                    className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-red-500 focus:opacity-100 lg:opacity-50 lg:hover:opacity-100"
                                                    title="Delete page"
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Resize Handle */}
            <div
                className="absolute top-0 right-0 w-1 h-full cursor-ew-resize hover:bg-blue-400 transition-colors z-[3001] max-md:hidden"
                onMouseDown={() => setIsResizing(true)}
            />

            {/* Token Expired Banner */}
            {tokenExpired && (
                <div className="p-2 border-t border-amber-200 bg-amber-50 text-center">
                    <p className="text-[11px] text-amber-700 mb-1.5">Session expired. Auto-save paused.</p>
                    <button
                        onClick={() => signIn("google").catch(() => {})}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-600 text-white text-[11px] font-medium rounded-md hover:bg-amber-700 transition-colors"
                    >
                        <LogIn size={12} /> Sign in again
                    </button>
                </div>
            )}

            {/* Footer */}
            <div className="p-2 border-t border-zinc-100 bg-zinc-50 flex flex-col gap-1.5">
                <div className="text-[10px] text-zinc-400 text-center flex items-center justify-center gap-1">
                    <HardDrive size={10} /> Connected to Drive
                </div>
                <div className="flex items-center gap-2 px-1">
                    {session?.user?.image && (
                        <img src={session.user.image} alt="avatar" className="w-5 h-5 rounded-full flex-shrink-0" />
                    )}
                    <span className="text-[11px] text-zinc-500 truncate flex-1 min-w-0">{session?.user?.email}</span>
                    <button
                        onClick={() => signOut({ callbackUrl: '/' })}
                        className="flex items-center gap-1 px-2 py-1 text-[11px] text-zinc-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                        title="Sign out"
                    >
                        <LogOut size={11} /> Sign out
                    </button>
                </div>
            </div>
        </div>
    );
}

