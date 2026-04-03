"use client";

import { useSession } from "next-auth/react";
import { FolderUp, Check, RotateCw, X } from "lucide-react";
import { useState } from "react";

interface GoogleDriveSaveButtonProps {
    roomId: string;
}

export default function GoogleDriveSaveButton({ roomId }: GoogleDriveSaveButtonProps) {
    const { data: session }: any = useSession();
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);

    // Naming State
    const [isNaming, setIsNaming] = useState(false);
    const [fileName, setFileName] = useState(roomId === 'demo' ? 'My First Note' : `Synapse Note ${roomId}`);
    const [customName, setCustomName] = useState("");

    const handleInitiateSave = () => {
        if (!session?.accessToken) {
            alert("Please sign in to save to Drive!");
            return;
        }

        // Force other components (Notebook) to flush state to localStorage
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('synapse:flush'));
        }

        // Set initial default name if empty
        if (!customName) setCustomName(fileName);
        setIsNaming(true);
    };

    const performSave = async () => {
        setIsNaming(false);
        setIsSaving(true);
        setFileName(customName);

        try {
            // --- Step A: Get or Create "Synapse Note" Folder ---
            const FOLDER_NAME = 'Synapse Note';
            const folderQuery = `name = '${FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;

            const folderSearchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(folderQuery)}`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });

            if (!folderSearchRes.ok) throw new Error("Folder search failed");

            const folderData = await folderSearchRes.json();
            let folderId = folderData.files?.[0]?.id;

            if (!folderId) {
                // Create Folder
                const folderMetadata = {
                    name: FOLDER_NAME,
                    mimeType: 'application/vnd.google-apps.folder'
                };

                const createFolderRes = await fetch('https://www.googleapis.com/drive/v3/files', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${session.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(folderMetadata)
                });

                if (!createFolderRes.ok) throw new Error("Folder creation failed");
                const createFolderData = await createFolderRes.json();
                folderId = createFolderData.id;
            }

            // --- Step B: Save File inside Folder ---

            // 1. Prepare Content
            const notebookKey = `synapse-notebook-${roomId || 'demo'}`;
            const canvasKey = `synapse-${roomId || 'demo'}`;

            const content = {
                meta: {
                    version: 1,
                    appName: "Synapse Note",
                    roomId: roomId,
                    originalName: customName,
                    updatedAt: new Date().toISOString()
                },
                payload: {
                    notebook: localStorage.getItem(notebookKey) || "",
                    canvas: localStorage.getItem(canvasKey) || "{}"
                }
            };

            const fileContent = JSON.stringify(content, null, 2);
            const safeName = customName.endsWith('.json') ? customName : `${customName}.json`;

            // 2. Check if file exists INSIDE the folder
            const query = `name = '${safeName}' and '${folderId}' in parents and trashed = false`;
            const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}`, {
                headers: { 'Authorization': `Bearer ${session.accessToken}` }
            });

            if (!searchRes.ok) throw new Error("File search failed");

            const searchData = await searchRes.json();
            const existingFileId = searchData.files?.[0]?.id;

            if (existingFileId) {
                // 3a. Update Existing File
                const updateRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`, {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${session.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: fileContent
                });

                if (!updateRes.ok) throw new Error("Update failed");

            } else {
                // 3b. Create New File INSIDE FOLDER
                const metadata = {
                    name: safeName,
                    mimeType: 'application/json',
                    parents: [folderId] // <--- Crucial: Save in folder
                };

                const form = new FormData();
                form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
                form.append('file', new Blob([fileContent], { type: 'application/json' }));

                const createRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${session.accessToken}` },
                    body: form,
                });

                if (!createRes.ok) throw new Error("Creation failed");
            }

            setLastSaved(new Date());

        } catch (e: any) {
            console.error(e);
            alert(`Save Error: ${e.message}`);
        } finally {
            setIsSaving(false);
        }
    };

    if (!session) return null;

    return (
        <>
            <button
                onClick={handleInitiateSave}
                disabled={isSaving}
                className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-md transition-all ${lastSaved ? "bg-green-600 hover:bg-green-700" : "bg-blue-600 hover:bg-blue-700"
                    } text-white disabled:opacity-50`}
                title={`Save as: ${fileName}.json`}
            >
                {isSaving ? (
                    <RotateCw size={16} className="animate-spin" />
                ) : lastSaved ? (
                    <Check size={16} />
                ) : (
                    <FolderUp size={16} />
                )}
                <span className="hidden md:inline">
                    {isSaving ? "Syncing..." : lastSaved ? "Saved" : "Save to Drive"}
                </span>
            </button>

            {/* Naming Modal */}
            {isNaming && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-card border border-border text-card-foreground p-6 rounded-lg shadow-xl w-full max-w-sm">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold">Save to Drive</h3>
                            <button onClick={() => setIsNaming(false)} className="text-muted-foreground hover:text-foreground">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1.5">File Name</label>
                                <input
                                    type="text"
                                    value={customName}
                                    onChange={(e) => setCustomName(e.target.value)}
                                    className="w-full px-3 py-2 bg-background border border-input rounded-md focus:ring-2 focus:ring-primary focus:outline-none"
                                    placeholder="My Amazing Project"
                                    autoFocus
                                />
                                <p className="text-xs text-muted-foreground mt-1 text-right">.json will be added automatically</p>
                            </div>

                            <div className="flex gap-2 justify-end">
                                <button
                                    onClick={() => setIsNaming(false)}
                                    className="px-4 py-2 text-sm text-foreground hover:bg-muted rounded-md"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={performSave}
                                    className="px-4 py-2 text-sm bg-primary text-primary-foreground hover:bg-primary/90 rounded-md shadow-sm"
                                >
                                    Save File
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
