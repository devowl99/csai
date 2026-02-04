import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { webrtcService } from '@/services/webrtcService';
import { useAuth } from '@/app/contexts/AuthContext';

export interface ChatMessage {
    id: string;
    senderId: string;
    sender: string;
    message: string;
    timestamp: string;
    isSystem?: boolean;
}

interface WebRTCContextType {
    localStream: MediaStream | null;
    remoteStreams: Map<string, MediaStream>; // identity 기반 Map으로 변경
    isAudioEnabled: boolean;
    isVideoEnabled: boolean;
    messages: ChatMessage[];
    joinRoom: (roomId: string) => Promise<void>;
    leaveRoom: () => void;
    toggleAudio: () => void;
    toggleVideo: () => void;
    sendMessage: (content: string) => void;
}

const WebRTCContext = createContext<WebRTCContextType | undefined>(undefined);



/**
 * WebRTC 연결 및 미디어 스트림을 관리하는 Provider
 * 화상 면접 시 카메라/마이크 제어, P2P 연결 관리
 * 
 * @example
 * <WebRTCProvider>
 *   <InterviewRoom />
 * </WebRTCProvider>
 */
export function WebRTCProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map()); // identity 기반 Map
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    // Initialize service callback
    useEffect(() => {
        // Track Added - HTML의 attachRemoteVideo 로직과 동일 (identity 기반)
        webrtcService.onRemoteTrack((stream, identity) => {
            setRemoteStreams((prev) => {
                const newMap = new Map(prev);
                newMap.set(identity, stream); // identity를 키로 사용
                return newMap;
            });
        });

        // Track Removed - HTML의 detachRemoteVideo 로직과 동일
        webrtcService.onRemoteTrackRemoved((identity) => {
            setRemoteStreams((prev) => {
                const newMap = new Map(prev);
                newMap.delete(identity);
                return newMap;
            });
        });

        webrtcService.onChatMessage((data) => {
            const newMessage: ChatMessage = {
                id: Date.now().toString() + Math.random().toString(),
                senderId: data.senderId || 'unknown',
                sender: data.nickname || data.senderName || 'Unknown',
                message: data.content,
                timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
                isSystem: data.type === 'ENTER' || data.type === 'LEAVE'
            };
            setMessages(prev => [...prev, newMessage]);
        });
    }, []);

    const joinRoom = useCallback(async (roomId: string) => {
        try {
            console.log("[WebRTCContext] Requesting user media...");
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true,
            });
            console.log("[WebRTCContext] User media obtained:", stream.id);

            setLocalStream(stream);
            await webrtcService.initialize(stream, user?.nickname || 'Guest'); // Pass username
            await webrtcService.joinRoom(roomId);

            // System message for join
            setMessages(prev => [...prev, {
                id: Date.now().toString(),
                senderId: 'system',
                sender: 'System',
                message: '면접 세션이 시작되었습니다.',
                timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
                isSystem: true
            }]);
        } catch (error) {
            console.error("[WebRTCContext] Failed to access media devices:", error);
            alert("카메라/마이크 권한이 필요합니다.");
            throw error;
        }
    }, [user?.nickname]);

    const leaveRoom = useCallback(() => {
        webrtcService.leaveRoom();
        setLocalStream(prev => {
            if (prev) {
                prev.getTracks().forEach(track => track.stop());
            }
            return null;
        });
        setRemoteStreams(new Map()); // Map 초기화
        setMessages([]); // Reset messages
    }, []);

    const toggleAudio = useCallback(() => {
        setIsAudioEnabled(prev => {
            const newState = !prev;
            webrtcService.toggleAudio(newState);
            // Also toggle local track explicitly if needed for UI feedback
            if (localStream) {
                localStream.getAudioTracks().forEach(track => track.enabled = newState);
            }
            return newState;
        });
    }, [localStream]);

    const toggleVideo = useCallback(() => {
        setIsVideoEnabled(prev => {
            const newState = !prev;
            webrtcService.toggleVideo(newState);
            if (localStream) {
                localStream.getVideoTracks().forEach(track => track.enabled = newState);
            }
            return newState;
        });
    }, [localStream]);

    const sendMessage = useCallback((content: string) => {
        webrtcService.sendChatMessage(content);
        // Add my message immediately
        const myMessage: ChatMessage = {
            id: Date.now().toString(),
            senderId: 'me', // handled by UI
            sender: '나',
            message: content,
            timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages(prev => [...prev, myMessage]);
    }, []);

    return (
        <WebRTCContext.Provider
            value={{
                localStream,
                remoteStreams,
                isAudioEnabled,
                isVideoEnabled,
                messages,
                joinRoom,
                leaveRoom,
                toggleAudio,
                toggleVideo,
                sendMessage
            }}
        >
            {children}
        </WebRTCContext.Provider>
    );
}

/**
 * WebRTC 기능에 접근하기 위한 Hook
 * WebRTCProvider 내에서만 사용 가능
 * 
 * @returns WebRTC context (localStream, remoteStream, 연결 함수 등)
 * @throws Error - Provider 외부에서 사용 시
 */
export function useWebRTC() {
    const context = useContext(WebRTCContext);
    if (!context) {
        throw new Error('useWebRTC must be used within a WebRTCProvider');
    }
    return context;
}
