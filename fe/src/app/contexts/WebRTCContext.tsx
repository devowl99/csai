import { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from "react";
import { webrtcService } from "@/services/webrtcService";
import { useAuth } from "@/app/contexts/AuthContext";

interface WebRTCContextType {
    localStream: MediaStream | null;
    remoteStreams: Map<string, MediaStream>;
    isAudioEnabled: boolean;
    isVideoEnabled: boolean;
    joinRoom: (roomId: string) => Promise<void>;
    leaveRoom: () => void;
    toggleAudio: () => void;
    toggleVideo: () => void;
    sendMessage: (content: string) => void;
}

const WebRTCContext = createContext<WebRTCContextType | undefined>(undefined);

export function WebRTCProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();

    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);

    // ✅ StrictMode/재렌더에서 중복 join 방지 (추가 안전장치)
    const lastJoinedSessionRef = useRef<string | null>(null);

    useEffect(() => {
        webrtcService.onRemoteTrack((stream, identity) => {
            setRemoteStreams((prev) => {
                const next = new Map(prev);
                next.set(identity, stream);
                return next;
            });
        });

        webrtcService.onRemoteTrackRemoved((identity) => {
            setRemoteStreams((prev) => {
                const next = new Map(prev);
                next.delete(identity);
                return next;
            });
        });
    }, []);

    const joinRoom = useCallback(
        async (roomId: string) => {
            // ✅ 같은 세션 재호출은 무시 (webrtcService에도 방지 로직 있지만 2중 방어)
            if (lastJoinedSessionRef.current === roomId) return;
            lastJoinedSessionRef.current = roomId;

            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                setLocalStream(stream);

                await webrtcService.initialize(stream, user?.nickname || "Guest");
                await webrtcService.joinRoom(roomId);
            } catch (error) {
                // 실패하면 ref 되돌려서 재시도 가능하게
                lastJoinedSessionRef.current = null;
                console.error("[WebRTCContext] Failed to join room:", error);
                alert("카메라/마이크 권한이 필요합니다.");
                throw error;
            }
        },
        [user?.nickname]
    );

    const leaveRoom = useCallback(() => {
        lastJoinedSessionRef.current = null;

        webrtcService.leaveRoom();

        setLocalStream((prev) => {
            if (prev) prev.getTracks().forEach((t) => t.stop());
            return null;
        });

        setRemoteStreams(new Map());
    }, []);

    const toggleAudio = useCallback(() => {
        setIsAudioEnabled((prev) => {
            const next = !prev;
            webrtcService.toggleAudio(next);
            if (localStream) localStream.getAudioTracks().forEach((t) => (t.enabled = next));
            return next;
        });
    }, [localStream]);

    const toggleVideo = useCallback(() => {
        setIsVideoEnabled((prev) => {
            const next = !prev;
            webrtcService.toggleVideo(next);
            if (localStream) localStream.getVideoTracks().forEach((t) => (t.enabled = next));
            return next;
        });
    }, [localStream]);

    const sendMessage = useCallback((content: string) => {
        webrtcService.sendChatMessage(content);
    }, []);

    return (
        <WebRTCContext.Provider
            value={{
                localStream,
                remoteStreams,
                isAudioEnabled,
                isVideoEnabled,
                joinRoom,
                leaveRoom,
                toggleAudio,
                toggleVideo,
                sendMessage,
            }}
        >
            {children}
        </WebRTCContext.Provider>
    );
}

export function useWebRTC() {
    const context = useContext(WebRTCContext);
    if (!context) throw new Error("useWebRTC must be used within a WebRTCProvider");
    return context;
}
