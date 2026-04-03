"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Notebook from "./Notebook";
import Canvas from "./Canvas";
import GoogleDriveSaveButton from "./GoogleDriveSaveButton";
import GoogleDriveLoadButton from "./GoogleDriveLoadButton";
import { PanelLeftClose, PanelLeft, Save, Share2 } from "lucide-react";

export default function Workspace({ roomId }: { roomId: string }) {
    const { data: session } = useSession();
    const [isSidebarOpen, setSidebarOpen] = useState(true);

    useEffect(() => {
        const handleClose = () => setSidebarOpen(false);
        window.addEventListener('synapse:close-sidebar', handleClose);
        return () => window.removeEventListener('synapse:close-sidebar', handleClose);
    }, []);

    if (!session) {
        return (
            <div className="flex items-center justify-center h-screen bg-zinc-50">
                <p className="text-zinc-500">Sign in to access your workspace</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-screen overflow-hidden">
            {/* Main Content Area */}
            <div className="flex-1 flex overflow-hidden">
                {/* Editor Split Pane */}
                <div className="flex-1 flex overflow-hidden relative">
                    <div className="flex-1 h-full overflow-hidden relative bg-zinc-100/50">
                        {/* Floating Sidebar Toggle when closed */}
                        {!isSidebarOpen && (
                            <button
                                onClick={() => setSidebarOpen(true)}
                                className="absolute top-4 left-4 z-[4000] p-2 bg-white/90 backdrop-blur border border-zinc-200 shadow-sm rounded-md text-zinc-600 hover:bg-zinc-50 transition-colors"
                                title="Open Sidebar"
                            >
                                <PanelLeft size={18} />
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


