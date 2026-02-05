import { createContext, useContext, useEffect, useState, useCallback, ReactNode, useRef } from 'react';
import { webrtcService } from '@/services/webrtcService';
import { useAuth } from '@/app/contexts/AuthContext';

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

    // ✅ join 중복 방지 (동일 roomId로 joinRoom이 여러 번 불리는 것 방지)
    const joiningRef = useRef<Promise<void> | null>(null);
    const joinedRoomIdRef = useRef<string | null>(null);

    useEffect(() => {
        webrtcService.onRemoteTrack((stream, identity) => {
            setRemoteStreams((prev) => {
                const newMap = new Map(prev);
                newMap.set(identity, stream);
                return newMap;
            });
        });

        webrtcService.onRemoteTrackRemoved((identity) => {
            setRemoteStreams((prev) => {
                const newMap = new Map(prev);
                newMap.delete(identity);
                return newMap;
            });
        });

        // ✅ 로컬 stream 업데이트 콜백 등록
        webrtcService.onLocalStream((stream) => {
            setLocalStream((prev) => {
                // 이전 stream의 track 정리
                if (prev) {
                    prev.getTracks().forEach((track) => {
                        // 다른 곳에서 사용 중이 아닐 수 있으므로 주의
                        // 하지만 새로운 stream이 생성되었으므로 이전 stream은 정리
                    });
                }
                return stream;
            });
        });
    }, []);

    const joinRoom = useCallback(
        async (roomId: string) => {
            // 이미 같은 방에 join 완료 상태면 중복 방지
            if (joinedRoomIdRef.current === roomId) {
                console.log('[WebRTCContext] Already joined room:', roomId);
                return;
            }

            // join 진행 중이면 동일 Promise 반환
            if (joiningRef.current) {
                console.log('[WebRTCContext] Join already in progress...');
                return joiningRef.current;
            }

            joiningRef.current = (async () => {
                try {
                    console.log('[WebRTCContext] Requesting user media...');
                    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                    console.log('[WebRTCContext] User media obtained:', stream.id);

                    setLocalStream(stream);

                    await webrtcService.initialize(stream, user?.nickname || 'Guest');
                    await webrtcService.joinRoom(roomId);

                    joinedRoomIdRef.current = roomId;
                } catch (error) {
                    console.error('[WebRTCContext] Failed to join room:', error);

                    // 실패 시 스트림 정리
                    setLocalStream((prev) => {
                        if (prev) prev.getTracks().forEach((t) => t.stop());
                        return null;
                    });
                    setRemoteStreams(new Map());
                    joinedRoomIdRef.current = null;

                    alert('카메라/마이크 권한이 필요하거나, 연결에 실패했습니다.');
                    throw error;
                } finally {
                    joiningRef.current = null;
                }
            })();

            return joiningRef.current;
        },
        [user?.nickname]
    );

    const leaveRoom = useCallback(() => {
        // UI state 먼저 초기화 (끊기면서 re-render 꼬임 방지)
        joinedRoomIdRef.current = null;

        webrtcService.leaveRoom();

        setLocalStream((prev) => {
            if (prev) prev.getTracks().forEach((track) => track.stop());
            return null;
        });

        setRemoteStreams(new Map());

        // 버튼 상태도 기본으로
        setIsAudioEnabled(true);
        setIsVideoEnabled(true);
    }, []);

    const toggleAudio = useCallback(() => {
        setIsAudioEnabled((prev) => {
            const newState = !prev;
            webrtcService.toggleAudio(newState);

            if (localStream) {
                localStream.getAudioTracks().forEach((track) => (track.enabled = newState));
            }
            return newState;
        });
    }, [localStream]);

    const toggleVideo = useCallback(() => {
        setIsVideoEnabled((prev) => {
            const newState = !prev;
            webrtcService.toggleVideo(newState);

            if (localStream) {
                localStream.getVideoTracks().forEach((track) => (track.enabled = newState));
            }
            return newState;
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
    if (!context) {
        throw new Error('useWebRTC must be used within a WebRTCProvider');
    }
    return context;
}
