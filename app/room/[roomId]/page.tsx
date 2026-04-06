import Workspace from "@/components/Workspace";

type Props = {
    params: Promise<{ roomId: string }>;
};

export default async function RoomPage({ params }: Props) {
    const { roomId } = await params;

    return (
        <div className="w-full h-[100dvh] overflow-hidden">
            <Workspace roomId={roomId} />
        </div>
    );
}

