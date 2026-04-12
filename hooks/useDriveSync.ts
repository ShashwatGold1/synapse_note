import { useState, useCallback } from "react";
import { Editor } from "tldraw";

interface UseDriveSyncProps {
    session: any;
    roomId: string;
    editor: Editor | null;
}

export function useDriveSync({ session, roomId, editor }: UseDriveSyncProps) {
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const [tokenExpired, setTokenExpired] = useState(false);

    const saveFile = useCallback(async (fileId: string | null, fileName: string) => {
        if (!session?.accessToken || !editor) return null;
        if (session.error === "RefreshAccessTokenError") {
            setTokenExpired(true);
            return null;
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
        setIsSaving(true);

        try {
            // 1. Prepare Content
            const notebookKey = `synapse-notebook-${roomId || 'demo'}`;
            const snapshot = editor.getSnapshot();

            const content = {
                meta: {
                    version: 1,
                    appName: "Synapse Note",
                    roomId: roomId,
                    originalName: fileName,
                    updatedAt: new Date().toISOString()
                },
                payload: {
                    notebook: typeof window !== 'undefined' ? localStorage.getItem(notebookKey) || "" : "",
                    canvas: snapshot
                }
            };

            const fileContent = JSON.stringify(content, null, 2);

            let newFileId = fileId;

            if (fileId) {
                // 2a. Update Existing (PATCH)
                const updateRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${session.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: fileContent
                });

                if (!updateRes.ok) {
                    const errBody = await updateRes.text().catch(() => "");
                    throw new Error(`Update failed (${updateRes.status}): ${errBody}`);
                }

            } else {
                // 2b. Create New File (POST)
                // Need folder ID. We assume "Synapse Note" folder exists or we create it.
                const FOLDER_NAME = 'Synapse Note';
                const folderQuery = `name = '${FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
                const folderRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(folderQuery)}`, {
                    headers: { 'Authorization': `Bearer ${session.accessToken}` }
                });
                const folderData = await folderRes.json();
                let folderId = folderData.files?.[0]?.id;

                if (!folderId) {
                    // Create Folder
                    const createFolderRes = await fetch('https://www.googleapis.com/drive/v3/files', {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${session.accessToken}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' })
                    });
                    folderId = (await createFolderRes.json()).id;
                }

                // Create File
                const metadata = {
                    name: fileName.endsWith('.json') ? fileName : `${fileName}.json`,
                    mimeType: 'application/json',
                    parents: [folderId]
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
                const createdData = await createRes.json();
                newFileId = createdData.id;
            }

            setLastSaved(new Date());
            return newFileId;

        } catch (e: any) {
            if (e?.message === 'Failed to fetch') {
                console.warn("Auto-Save: network unavailable, will retry on next save.");
            } else {
                console.error("Auto-Save Error:", e);
            }
            return null;
        } finally {
            setIsSaving(false);
        }
    }, [session, roomId, editor]);

    return {
        saveFile,
        isSaving,
        lastSaved,
        tokenExpired
    };
}
