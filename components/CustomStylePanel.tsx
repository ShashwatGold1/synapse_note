"use client";

import { DefaultStylePanel } from 'tldraw';
import { Palette, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import clsx from 'clsx';

export default function CustomStylePanel() {
    const [isOpen, setIsOpen] = useState(true);

    return (
        <div 
            className="synapse-style-panel-override absolute right-4 top-16 z-[2000] pointer-events-auto"
        >
            <div
                className={clsx(
                    "bg-white/90 backdrop-blur border border-zinc-200 rounded-lg shadow-sm transition-all duration-300 ease-in-out flex flex-col",
                    isOpen ? "w-fit max-h-[60vh] overflow-hidden" : "w-10 h-10 items-center justify-center cursor-pointer hover:bg-zinc-50"
                )}
                onClick={() => !isOpen && setIsOpen(true)}
                title={!isOpen ? "Show Styles" : undefined}
            >
                {!isOpen ? (
                    <Palette size={16} className="text-zinc-600" />
                ) : (
                    <>
                        <div className="p-3 flex-none border-b border-zinc-100 font-medium text-xs text-zinc-500 uppercase flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Palette size={14} /> Styles
                            </div>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
                                className="p-1 hover:bg-zinc-200 rounded text-zinc-500 transition-colors"
                            >
                                <ChevronDown size={14} />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-tl-scrollbar overflow-x-hidden flex justify-center">
                            <DefaultStylePanel />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
