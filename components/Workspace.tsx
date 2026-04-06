"use client";

import { useState, useEffect } from "react";
import Canvas from "./Canvas";
import { PanelLeft } from "lucide-react";

export default function Workspace({ roomId }: { roomId: string }) {
    const [isSidebarOpen, setSidebarOpen] = useState(true);

    useEffect(() => {
        const syncSidebarForViewport = () => {
            if (window.innerWidth < 768) {
                setSidebarOpen(false);
            }
        };

        syncSidebarForViewport();
        window.addEventListener('resize', syncSidebarForViewport);
        return () => window.removeEventListener('resize', syncSidebarForViewport);
    }, []);

    useEffect(() => {
        const handleClose = () => setSidebarOpen(false);
        window.addEventListener('synapse:close-sidebar', handleClose);
        return () => window.removeEventListener('synapse:close-sidebar', handleClose);
    }, []);

    return (
        <div className="flex flex-col h-[100dvh] w-full overflow-hidden" data-cache-bust="true">
            {/* Main Content Area */}
            <div className="flex-1 min-h-0 flex overflow-hidden">
                {/* Editor Split Pane */}
                <div className="flex-1 min-w-0 flex overflow-hidden relative">
                    <div className="flex-1 min-w-0 h-full overflow-hidden relative bg-zinc-100/50">
                        {/* Floating Sidebar Toggle when closed */}
                        {!isSidebarOpen && (
                            <button
                                onClick={() => setSidebarOpen(true)}
                                className="absolute top-4 left-4 md:top-4 md:left-4 z-[4000] p-2.5 md:p-2 bg-white/90 backdrop-blur border border-zinc-200 shadow-sm rounded-lg md:rounded-md text-zinc-600 hover:bg-zinc-50 active:bg-zinc-100 transition-colors touch-manipulation"
                                title="Open Sidebar"
                            >
                                <PanelLeft size={20} className="md:w-[18px] md:h-[18px]" />
                            </button>
                        )}
                        {/* Sidebar is now internal to Canvas, controlled via prop */}
                        <Canvas roomId={roomId} isSidebarOpen={isSidebarOpen} />
                    </div>
                </div>
            </div>
        </div>
    );
}

