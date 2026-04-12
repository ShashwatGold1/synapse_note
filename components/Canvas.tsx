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
import TextFormatBar from './text-format/TextFormatBar';
import { extendedTipTapExtensions } from './text-format/extensions';
import { applyAllBgs } from './text-format/shapeBg';
import { MindMapShapeUtil } from './MindMapShape';

const Tldraw = dynamic(async () => (await import('tldraw')).Tldraw, {
    ssr: false,
    loading: () => <div className="w-full h-full flex items-center justify-center text-muted-foreground">Loading Canvas...</div>
});

// Stable outside the component so Tldraw never sees a new reference
const TEXT_OPTIONS = { tipTapConfig: { extensions: extendedTipTapExtensions } };
const SHAPE_UTILS = [MindMapShapeUtil];

const COMPONENTS_DESKTOP = {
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
    StylePanel: CustomStylePanel,
    RichTextToolbar: TextFormatBar,
} as const;

const COMPONENTS_MOBILE = {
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
    RichTextToolbar: TextFormatBar,
} as const;

export default function Canvas({ className, roomId, isSidebarOpen = true }: { className?: string, roomId?: string, isSidebarOpen?: boolean }) {
    const persistenceKey = `synapse-${roomId || 'demo'}`;
    const [editor, setEditor] = useState<any>(null);
    const [sidebarWidth, setSidebarWidth] = useState(256);
    const [isMobileViewport, setIsMobileViewport] = useState(false);

    useEffect(() => {
        const update = () => setIsMobileViewport(window.innerWidth < 768);
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);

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

    const components = isMobileViewport ? COMPONENTS_MOBILE : COMPONENTS_DESKTOP;

    return (
        <div
            className={className}
            style={{
                width: '100%',
                height: '100%',
                position: 'relative',
                '--sidebar-offset': isSidebarOpen && !isMobileViewport ? `${sidebarWidth / 2}px` : '0px'
            } as React.CSSProperties}
        >
            <div className="absolute inset-0">
                <Tldraw
                    persistenceKey={persistenceKey}
                    shapeUtils={SHAPE_UTILS}
                    textOptions={TEXT_OPTIONS}
                    components={components}
                    onMount={(editor) => {
                        setEditor(editor);
                        applyAllBgs();

                        editor.store.listen((entry) => {
                            if (Object.keys(entry.changes.updated).some(k => k.startsWith('camera'))) {
                                const zoom = editor.getZoomLevel();
                                if (zoom < 0.4) editor.setStyleForNextShapes(DefaultSizeStyle, 'xl');
                                else if (zoom < 0.8) editor.setStyleForNextShapes(DefaultSizeStyle, 'l');
                                else if (zoom > 1.5) editor.setStyleForNextShapes(DefaultSizeStyle, 's');
                                else editor.setStyleForNextShapes(DefaultSizeStyle, 'm');
                            }
                        });

                        try {
                            const saved = localStorage.getItem(persistenceKey);
                            if (saved) {
                                const snapshot = JSON.parse(saved);
                                // @ts-ignore
                                loadSnapshot(editor.store, cleanSnapshot(snapshot));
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
