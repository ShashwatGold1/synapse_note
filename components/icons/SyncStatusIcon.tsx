import { DriveLogo } from "./GoogleDriveIcon";
import clsx from "clsx";

interface SyncStatusIconProps {
    status: 'synced' | 'unsynced' | 'loading';
    className?: string;
}

export function SyncStatusIcon({ status, className }: SyncStatusIconProps) {
    return (
        <div className={clsx(
            "relative flex items-center justify-center rounded-full border transition-colors",
            status === 'synced' && "bg-green-50 border-green-500",
            status === 'unsynced' && "bg-yellow-50 border-yellow-500",
            status === 'loading' && "bg-zinc-50 border-zinc-300",
            "w-6 h-6", // Container size
            className
        )}>
            {/* The Logo, slightly smaller than container */}
            <DriveLogo className="w-3.5 h-3.5" />

            {/* Optional dot indicator for extra clarity? Maybe not needed if border is colored. */}
        </div>
    );
}
