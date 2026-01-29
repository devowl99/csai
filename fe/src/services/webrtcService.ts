// WebRTC Service - Mock implementation using BroadcastChannel

// Mock types for signaling
type SignalType = 'user-joined' | 'offer' | 'answer' | 'ice-candidate' | 'user-left' | 'chat-message';

interface SignalMessage {
    type: SignalType;
    payload: any;
    senderId?: string;
    senderName?: string;
    targetId?: string;
}

// Mock configuration for WebRTC
const RTC_CONFIG: RTCConfiguration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
    ],
};

export class WebRTCService {
    private peerConnection: RTCPeerConnection | null = null;
    private localStream: MediaStream | null = null;
    // remoteStream is managed via remoteStreams array in WebRTCContext
    private onTrackCallback: ((stream: MediaStream) => void) | null = null;
    private onMessageCallback: ((message: any) => void) | null = null;
    private mockChannel: BroadcastChannel | null = null;
    private userId: string;
    private userName: string = "User";
    private roomId: string | null = null;

    constructor() {
        // Generate a random user ID for mock identity
        this.userId = `user-${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * WebRTC 서비스 초기화
     * @param localStream - 로컬 미디어 스트림 (카메라/마이크)
     * @param userName - 사용자 이름 (기본값: "User")
     */
    public async initialize(localStream: MediaStream, userName: string = "User"): Promise<void> {
        this.localStream = localStream;
        this.userName = userName;
    }

    /**
     * 원격 참가자의 미디어 트랙 수신 시 호출될 콜백 설정
     * @param callback - 원격 스트림 수신 시 실행될 함수
     */
    public onRemoteTrack(callback: (stream: MediaStream) => void): void {
        this.onTrackCallback = callback;
    }

    /**
     * 채팅 메시지 수신 시 호출될 콜백 설정
     * @param callback - 메시지 수신 시 실행될 함수
     */
    public onChatMessage(callback: (message: any) => void): void {
        this.onMessageCallback = callback;
    }

    /**
     * 면접 룸 참여
     * Mock 모드: BroadcastChannel을 사용해 브라우저 탭 간 통신
     * 실제 모드: WebSocket 시그널링 서버 연결
     * @param roomId - 참여할 룸 ID
     */
    public async joinRoom(roomId: string): Promise<void> {
        this.roomId = roomId;
        console.log(`[WebRTC] Joining room: ${roomId} as ${this.userId}`);

        // Use BroadcastChannel to simulate signaling within the same browser
        // This allows testing with two tabs
        this.mockChannel = new BroadcastChannel(`webrtc-room-${roomId}`);

        this.mockChannel.onmessage = this.handleSignalingMessage.bind(this);

        // Announce join
        this.sendSignal('user-joined', { userId: this.userId });
    }

    /**
     * 현재 룸에서 나가기
     * 모든 연결 정리 및 다른 참가자에게 알림
     */
    public leaveRoom(): void {
        if (this.roomId) {
            this.sendSignal('user-left', { userId: this.userId });
        }
        this.cleanup();
    }

    // Cleanup resources
    private cleanup(): void {
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }
        if (this.mockChannel) {
            this.mockChannel.close();
            this.mockChannel = null;
        }
        this.roomId = null;
        // Remote stream is managed in WebRTCContext
    }

    /**
     * 오디오(마이크) 켜기/끄기
     * @param enabled - true: 오디오 활성화, false: 음소거
     */
    public toggleAudio(enabled: boolean): void {
        if (this.localStream) {
            this.localStream.getAudioTracks().forEach(track => {
                track.enabled = enabled;
            });
        }
    }

    /**
     * 비디오(카메라) 켜기/끄기
     * @param enabled - true: 비디오 활성화, false: 카메라 끄기
     */
    public toggleVideo(enabled: boolean): void {
        if (this.localStream) {
            this.localStream.getVideoTracks().forEach(track => {
                track.enabled = enabled;
            });
        }
    }

    /**
     * 채팅 메시지 전송
     * @param message - 전송할 메시지 내용
     */
    public sendChatMessage(message: string): void {
        this.sendSignal('chat-message', { message, timestamp: new Date().toISOString() });
    }

    // --- Signaling Logic (Mock) ---

    private sendSignal(type: SignalType, payload: any, targetId?: string): void {
        if (!this.mockChannel) return;

        // Simulate network delay
        setTimeout(() => {
            this.mockChannel?.postMessage({
                type,
                payload,
                senderId: this.userId,
                senderName: this.userName,
                targetId
            } as SignalMessage);
        }, 100);
    }

    private async handleSignalingMessage(event: MessageEvent<SignalMessage>): Promise<void> {
        const { type, payload, senderId, targetId } = event.data;

        // Ignore own messages
        if (senderId === this.userId) return;

        // Ignore messages meant for others
        if (targetId && targetId !== this.userId) return;

        console.log(`[WebRTC] Received signal: ${type} from ${senderId}`);

        switch (type) {
            case 'user-joined':
                await this.createPeerConnection(senderId!);
                const offer = await this.peerConnection!.createOffer();
                await this.peerConnection!.setLocalDescription(offer);
                this.sendSignal('offer', offer, senderId);
                break;

            case 'offer':
                await this.createPeerConnection(senderId!);
                await this.peerConnection!.setRemoteDescription(new RTCSessionDescription(payload));
                const answer = await this.peerConnection!.createAnswer();
                await this.peerConnection!.setLocalDescription(answer);
                this.sendSignal('answer', answer, senderId);
                break;

            case 'answer':
                if (this.peerConnection) {
                    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(payload));
                }
                break;

            case 'ice-candidate':
                if (this.peerConnection && payload) {
                    await this.peerConnection.addIceCandidate(new RTCIceCandidate(payload));
                }
                break;

            case 'chat-message':
                if (this.onMessageCallback) {
                    this.onMessageCallback({
                        senderId,
                        senderName: event.data.senderName,
                        ...payload
                    });
                }
                break;

            case 'user-left':
                this.cleanup(); // Simple cleanup for mock
                // TODO: Notify UI to remove video
                if (this.onTrackCallback && this.localStream) {
                    // Revert to only local stream or empty
                    // For now just logging
                    console.log("User left, cleaning up remote stream");
                }
                break;
        }
    }

    private async createPeerConnection(targetUserId: string): Promise<void> {
        if (this.peerConnection) return; // Already connected

        console.log(`[WebRTC] Creating PeerConnection for ${targetUserId}`);
        this.peerConnection = new RTCPeerConnection(RTC_CONFIG);

        // Add local tracks
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                this.peerConnection!.addTrack(track, this.localStream!);
            });
        }

        // Handle remote tracks
        this.peerConnection.ontrack = (event) => {
            console.log('[WebRTC] Remote track received');
            const stream = event.streams[0];
            // Remote stream is managed in WebRTCContext via callback
            if (this.onTrackCallback) {
                this.onTrackCallback(stream);
            }
        };

        // Handle ICE candidates
        this.peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                this.sendSignal('ice-candidate', event.candidate, targetUserId);
            }
        };

        // Connection state changes
        this.peerConnection.onconnectionstatechange = () => {
            console.log(`[WebRTC] Connection state: ${this.peerConnection?.connectionState}`);
        };
    }
}

export const webrtcService = new WebRTCService();
