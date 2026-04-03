"use client";

import { useSession } from "next-auth/react";
import { FolderOpen, FileJson, X, RefreshCw, Loader2, HardDrive, Cloud } from "lucide-react"; // Added Icons
import { useState } from "react";
import { SyncStatusIcon } from "./icons/SyncStatusIcon";

interface GoogleDriveLoadButtonProps {
    roomId: string;
}

interface DriveFile {
    id: string;
    name: string;
    createdTime: string;
}

export default function GoogleDriveLoadButton({ roomId }: GoogleDriveLoadButtonProps) {
    const { data: session }: any = useSession();
    const [isOpen, setIsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<'drive' | 'local'>('drive'); // New Tab State
    const [fileList, setFileList] = useState<DriveFile[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadError, setIsLoadError] = useState("");

    // Helper to restore state from loaded JSON
    const restoreProjectState = (data: any) => {
        try {
            if (!data.payload) {
                alert("Invalid file format: Missing payload");
                return;
            }

            const notebookKey = `synapse-notebook-${roomId || 'demo'}`;
            const canvasKey = `synapse-${roomId || 'demo'}`;

            if (data.payload.notebook) localStorage.setItem(notebookKey, data.payload.notebook);
            if (data.payload.canvas) {
                const canvasData = typeof data.payload.canvas === 'object'
                    ? JSON.stringify(data.payload.canvas)
                    : data.payload.canvas;
                localStorage.setItem(canvasKey, canvasData);
            }

            // Force Reload to apply changes
            window.location.reload();
        } catch (e) {
            console.error("Restore Error:", e);
            alert("Failed to restore project state");
        }
    };

    const fetchFiles = async () => {
        if (!session?.accessToken) return;
        setIsLoading(true);
        setIsLoadError("");

        try {
            // 1. Find "Synapse Note" Folder
            const FOLDER_NAME = 'Synapse Note';
            const folderQuery = `name = '${FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;

            const folderRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(folderQuery)}`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });

            if (!folderRes.ok) {
                const err = await folderRes.text();
                throw new Error(`Folder Search Failed: ${folderRes.status} ${err}`);
            }

            const folderData = await folderRes.json();
            const folderId = folderData.files?.[0]?.id;

            if (!folderId) {
                setFileList([]); // No folder means no files yet
                return;
            }

            // 2. List Files inside Folder
            // Order by Modified Time (Newest First)
            const fileQuery = `'${folderId}' in parents and mimeType = 'application/json' and trashed = false`;
            const listRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(fileQuery)}&orderBy=modifiedTime desc&fields=files(id, name, createdTime)`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });

            if (!listRes.ok) {
                const err = await listRes.text();
                throw new Error(`File List Failed: ${listRes.status} ${err}`);
            }

            const listData = await listRes.json();
            setFileList(listData.files || []);

        } catch (e: any) {
            console.error(e);
            setIsLoadError(e.message || "Failed to load list.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenModal = () => {
        setIsOpen(true);
        // Only fetch if session exists and defaulting to drive, but we allow opening modal without session for Local tab?
        // Current logic requires session for button to render.
        if (session?.accessToken) {
            fetchFiles();
        }
    };

    const loadDriveFile = async (fileId: string) => {
        setIsLoading(true);
        try {
            const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });

            if (!res.ok) throw new Error("Failed to download file");
            const data = await res.json();
            restoreProjectState(data);

        } catch (e) {
            console.error(e);
            alert("Failed to open file from Drive");
        } finally {
            setIsLoading(false);
        }
    };

    const handleLocalFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const content = e.target?.result as string;
                const data = JSON.parse(content);
                restoreProjectState(data);
            } catch (err) {
                console.error("Local Load Error:", err);
                alert("Failed to parse local file. Is it a valid JSON?");
            }
        };
        reader.readAsText(file);
    };

    if (!session) return null;

    return (
        <>
            <button
                onClick={handleOpenModal}
                className="flex items-center gap-2 px-3 py-1.5 bg-secondary text-secondary-foreground text-sm rounded-md hover:bg-secondary/80 transition-colors"
                title="Open Project"
            >
                <FolderOpen size={16} />
                <span className="hidden md:inline">Open</span>
            </button>

            {/* File List Modal */}
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-card border border-border text-card-foreground rounded-lg shadow-xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden">

                        {/* Modal Header */}
                        <div className="p-4 border-b border-border flex justify-between items-center bg-muted/30">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                                <FolderOpen size={20} />
                                Open Project
                            </h3>
                            <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">
                                <X size={20} />
                            </button>
                        </div>

                        {/* Tabs */}
                        <div className="flex border-b border-border">
                            <button
                                onClick={() => setActiveTab('drive')}
                                className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${activeTab === 'drive'
                                    ? 'bg-card text-primary border-b-2 border-primary'
                                    : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                            >
                                <Cloud size={16} /> Google Drive
                            </button>
                            <button
                                onClick={() => setActiveTab('local')}
                                className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${activeTab === 'local'
                                    ? 'bg-card text-primary border-b-2 border-primary'
                                    : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                            >
                                <HardDrive size={16} /> Local Device
                            </button>
                        </div>

                        {/* Content Area */}
                        <div className="flex-1 overflow-y-auto min-h-[300px] p-4 bg-muted/10">

                            {/* Drive Tab Content */}
                            {activeTab === 'drive' && (
                                <div className="space-y-2">
                                    {isLoading ? (
                                        <div className="flex h-40 items-center justify-center text-muted-foreground">
                                            <Loader2 size={24} className="animate-spin mr-2" /> Loading Drive...
                                        </div>
                                    ) : isLoadError ? (
                                        <div className="text-center text-red-500 p-4">
                                            <p className="mb-2">Error Loading Files</p>
                                            <p className="text-xs font-mono bg-muted p-2 rounded mb-4">{isLoadError}</p>
                                            <button onClick={fetchFiles} className="text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded-md inline-flex items-center gap-1">
                                                <RefreshCw size={12} /> Retry
                                            </button>
                                        </div>
                                    ) : fileList.length === 0 ? (
                                        <div className="flex h-40 items-center justify-center text-muted-foreground text-center p-4">
                                            <p>No Synapse Note files found in Drive.</p>
                                        </div>
                                    ) : (
                                        fileList.map((file) => (
                                            <button
                                                key={file.id}
                                                onClick={() => loadDriveFile(file.id)}
                                                className="w-full flex items-center gap-3 p-3 bg-card hover:bg-accent border border-border/50 rounded-md transition-colors text-left group"
                                            >
                                                <SyncStatusIcon status="synced" className="flex-shrink-0 group-hover:scale-110 transition-transform" />
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-medium truncate">{file.name.replace('.json', '')}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {new Date(file.createdTime).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}

                            {/* Local Tab Content */}
                            {activeTab === 'local' && (
                                <div className="flex flex-col items-center justify-center h-full p-8 text-center space-y-4">
                                    <div className="p-4 bg-accent/20 rounded-full text-accent-foreground mb-2">
                                        <HardDrive size={48} strokeWidth={1.5} />
                                    </div>
                                    <div>
                                        <h4 className="font-medium mb-1">Upload from Device</h4>
                                        <p className="text-sm text-muted-foreground">Open a .json file from your computer or mobile.</p>
                                    </div>

                                    <label className="cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2.5 rounded-md text-sm font-medium transition-colors shadow-sm inline-flex items-center gap-2">
                                        <FolderOpen size={16} />
                                        Choose File
                                        <input
                                            type="file"
                                            accept=".json"
                                            className="hidden"
                                            onChange={handleLocalFileUpload}
                                        />
                                    </label>
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
