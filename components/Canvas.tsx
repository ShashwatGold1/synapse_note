"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import 'tldraw/tldraw.css';
import { getSnapshot, loadSnapshot, DefaultSizeStyle } from 'tldraw';

import LayersPanel from './LayersPanel';
import { cleanSnapshot } from './snapshot-utils';
import SelectionMenu from './SelectionMenu';
import FileSidebar from './FileSidebar';
import TopToolbar from './TopToolbar';
import CustomStylePanel from './CustomStylePanel';

const Tldraw = dynamic(async () => (await import('tldraw')).Tldraw, {
    ssr: false,
    loading: () => <div className="w-full h-full flex items-center justify-center text-muted-foreground">Loading Canvas...</div>
});

// Wrapper to handle theme syncing and persistence
export default function Canvas({ className, roomId, isSidebarOpen = true }: { className?: string, roomId?: string, isSidebarOpen?: boolean }) {
    // Use roomId for persistence key to allow different saves per room
    const persistenceKey = `synapse-${roomId || 'demo'}`;
    const [editor, setEditor] = useState<any>(null);
    const [sidebarWidth, setSidebarWidth] = useState(256);

    // Manual sync on flush
    useEffect(() => {
        const handleFlush = () => {
            if (editor) {
                // @ts-ignore
                const snapshot = getSnapshot(editor.store);
                localStorage.setItem(persistenceKey, JSON.stringify(snapshot));
            }
        };

        window.addEventListener('synapse:flush', handleFlush);
        return () => window.removeEventListener('synapse:flush', handleFlush);
    }, [editor, persistenceKey]);

    return (
        <div 
            className={className} 
            style={{ 
                width: '100%', 
                height: '100%', 
                position: 'relative',
                '--sidebar-offset': isSidebarOpen ? `${sidebarWidth / 2}px` : '0px'
            } as React.CSSProperties}
        >
            <div className="absolute inset-0">
                <Tldraw
                    persistenceKey={persistenceKey}
                    // Hide Default UI Elements
                    components={{
                        // Toolbar is visible (restored) implies we don't null it here
                        PageMenu: null,
                        MainMenu: null,
                        HelpMenu: null,
                        NavigationPanel: null,
                        DebugPanel: null,
                        Minimap: null,
                        SharePanel: null,
                        QuickActions: null,
                        ZoomMenu: null,
                        MenuPanel: null,
                        HelperButtons: null,
                        ActionsMenu: null,
                        KeyboardShortcutsDialog: null,
                        StylePanel: CustomStylePanel
                    }}
                    onMount={(editor) => {
                        setEditor(editor);

                        // Dynamic zoom thickness observer
                        editor.store.listen((entry) => {
                            if (Object.keys(entry.changes.updated).some(k => k.startsWith('camera'))) {
                                const zoom = editor.getZoomLevel();
                                if (zoom < 0.4) editor.setStyleForNextShapes(DefaultSizeStyle, 'xl');
                                else if (zoom < 0.8) editor.setStyleForNextShapes(DefaultSizeStyle, 'l');
                                else if (zoom > 1.5) editor.setStyleForNextShapes(DefaultSizeStyle, 's');
                                else editor.setStyleForNextShapes(DefaultSizeStyle, 'm');
                            }
                        });

                        // Force load from localStorage to ensure Drive files are rendered
                        // This overrides Tldraw's default IDB cache if we just restored from a file
                        try {
                            const saved = localStorage.getItem(persistenceKey);
                            if (saved) {
                                const snapshot = JSON.parse(saved);
                                // @ts-ignore
                                loadSnapshot(editor.store, cleanSnapshot(snapshot));
                                // Erase it so future reloads naturally utilize the fresh IndexedDB autosaves natively
                                localStorage.removeItem(persistenceKey);
                            }
                        } catch (e) {
                            console.error("Failed to load persistence snapshot", e);
                        }
                    }}
                >
                    <FileSidebar
                        roomId={roomId || 'demo'}
                        isOpen={isSidebarOpen}
                        width={sidebarWidth}
                        setWidth={setSidebarWidth}
                    />
                    <TopToolbar />
                    <LayersPanel
                        isSidebarOpen={isSidebarOpen}
                        sidebarWidth={sidebarWidth}
                    />
                    <SelectionMenu />
                </Tldraw>
            </div>
        </div>
    );
}
