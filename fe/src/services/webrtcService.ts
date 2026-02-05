import { Room, RoomEvent, RemoteParticipant, RemoteTrackPublication, RemoteTrack, Participant, Track } from 'livekit-client';
import SockJS from 'sockjs-client';
import Stomp from 'stompjs';

export class WebRTCService {
    private room: Room | null = null;
    private stompClient: any = null;

    // Callbacks
    private onTrackCallback: ((stream: MediaStream, participantIdentity: string) => void) | null = null;
    private onTrackRemovedCallback: ((participantIdentity: string) => void) | null = null;
    private onChatMessageCallback: ((message: any) => void) | null = null;
    private onConnectionChangeCallback: ((connected: boolean) => void) | null = null;
    private onParticipantConnectedCallback: ((participantIdentity: string, participantName: string) => void) | null = null;
    private onParticipantDisconnectedCallback: ((participantIdentity: string) => void) | null = null;
    private onParticipantStateChangedCallback: ((participantIdentity: string, isMuted: boolean, isVideoOn: boolean) => void) | null = null;

    private userId: string = '';
    private userName: string = 'User';
    private sessionId: string | null = null;

    // State
    private isConnected = false;

    constructor() { }

    /**
     * Initialize service - mostly for setting user info locally
     */
    public async initialize(localStream: MediaStream, userName: string = "User"): Promise<void> {
        this.userName = userName;
        // userId will be assigned by backend or logic? 
        // In session-test, sessionId is input. 
        // Let's generate a temporary ID or wait for login. 
        // For now, we trust the auth context or just keep local state.
    }

    public onRemoteTrack(callback: (stream: MediaStream, participantIdentity: string) => void): void {
        this.onTrackCallback = callback;
    }

    public onRemoteTrackRemoved(callback: (participantIdentity: string) => void): void {
        this.onTrackRemovedCallback = callback;
    }

    public onChatMessage(callback: (message: any) => void): void {
        this.onChatMessageCallback = callback;
    }

    public onConnectionChange(callback: (connected: boolean) => void): void {
        this.onConnectionChangeCallback = callback;
    }

    public onParticipantConnected(callback: (participantIdentity: string, participantName: string) => void): void {
        this.onParticipantConnectedCallback = callback;
    }

    public onParticipantDisconnected(callback: (participantIdentity: string) => void): void {
        this.onParticipantDisconnectedCallback = callback;
    }

    public onParticipantStateChanged(callback: (participantIdentity: string, isMuted: boolean, isVideoOn: boolean) => void): void {
        this.onParticipantStateChangedCallback = callback;
    }

    /**
     * Join Room: Connects Chat (Stomp) first, then Video (LiveKit) triggers on ENTER.
     */
    public async joinRoom(sessionId: string): Promise<void> {
        // 이미 연결되어 있으면 중복 연결 방지
        if (this.isConnected && this.sessionId === sessionId) {
            console.log(`[WebRTCService] Already connected to session: ${sessionId}`);
            return;
        }

        // 이전 연결이 있으면 먼저 해제
        if (this.stompClient && this.stompClient.connected) {
            console.log(`[WebRTCService] Disconnecting previous connection`);
            this.stompClient.disconnect();
            this.stompClient = null;
            this.isConnected = false;
        }

        this.sessionId = sessionId;
        console.log(`[WebRTCService] Joining session: ${sessionId}`);

        // 1. Connect Chat (Stomp)
        await this.connectChat(sessionId);
    }

    public leaveRoom(): void {
        // Disconnect LiveKit
        if (this.room) {
            this.room.disconnect();
            this.room = null;
        }

        // Disconnect Chat (구독 해제 포함)
        if (this.stompClient) {
            // 구독 해제
            if ((this.stompClient as any).subscription) {
                (this.stompClient as any).subscription.unsubscribe();
                (this.stompClient as any).subscription = null;
            }
            
            // 연결 해제
            if (this.stompClient.connected) {
                this.stompClient.disconnect();
            }
            this.stompClient = null;
        }

        // ✅ 스트림 캐시 초기화
        this.participantStreamCache.clear();

        const wasConnected = this.isConnected;
        this.isConnected = false;
        
        // 연결 상태 콜백 호출 (연결되어 있었던 경우에만)
        if (wasConnected && this.onConnectionChangeCallback) {
            this.onConnectionChangeCallback(false);
        }
        
        this.sessionId = null;
    }

    public toggleAudio(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setMicrophoneEnabled(enabled);
        }
    }

    public toggleVideo(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setCameraEnabled(enabled);
        }
    }

    public sendChatMessage(message: string): void {
        if (!this.stompClient || !this.isConnected) return;

        const payload = {
            sessionId: Number(this.sessionId),
            content: message,
            timestamp: new Date().toISOString(),
        };

        this.stompClient.send("/app/chat.send", {}, JSON.stringify(payload));
    }

    // --- Internal Logic ---

    private connectChat(sessionId: string): Promise<void> {
        return new Promise((resolve, reject) => {
            // 이미 연결되어 있으면 중복 연결 방지
            if (this.stompClient && this.stompClient.connected) {
                console.log("[WebRTCService] Stomp already connected");
                resolve();
                return;
            }

            const socket = new SockJS('/ws/chat'); // Proxy handles /ws/chat -> backend
            this.stompClient = Stomp.over(socket);
            this.stompClient.debug = () => { }; // Disable verbose debug

            this.stompClient.connect(
                { sessionId: sessionId },
                () => {
                    console.log("[WebRTCService] Stomp Connected");
                    this.isConnected = true;
                    
                    // 연결 상태 콜백 호출
                    if (this.onConnectionChangeCallback) {
                        this.onConnectionChangeCallback(true);
                    }

                    // Subscribe (중복 구독 방지)
                    // 백엔드가 구독 시 자동으로 ENTER를 처리하므로, 여기서는 구독만 하고
                    // /app/chat.enter는 보내지 않음 (중복 방지)
                    const subscription = this.stompClient.subscribe(`/topic/room/${sessionId}`, (message: any) => {
                        const data = JSON.parse(message.body);
                        console.log("[WebRTCService] Received STOMP message:", data);
                        this.handleSocketMessage(data);
                    });

                    // 구독 정보 저장 (나중에 해제하기 위해)
                    (this.stompClient as any).subscription = subscription;

                    // 백엔드의 handleWebSocketSubscribeListener가 구독 시 자동으로 ENTER를 처리하므로
                    // 여기서는 /app/chat.enter를 보내지 않음 (중복 방지)
                    // 만약 백엔드에서 자동 처리가 안 되면 아래 주석을 해제
                    // this.stompClient.send("/app/chat.enter", {}, JSON.stringify({ sessionId: Number(sessionId) }));

                    resolve();
                },
                (err: any) => {
                    console.error("Stomp Connection Error:", err);
                    this.isConnected = false;
                    
                    // 연결 상태 콜백 호출
                    if (this.onConnectionChangeCallback) {
                        this.onConnectionChangeCallback(false);
                    }
                    
                    reject(err);
                }
            );
        });
    }

    private handleSocketMessage(data: any) {
        console.log("[WebRTCService] Received STOMP message:", data);
        
        // Handle Chat & System messages
        if (data.type === 'ENTER') {
            // Check if it's me or someone else? 
            // In session-test, ENTER triggers video connection.
            // We should ensure we only connect video once.
            if (!this.room) {
                this.connectLiveKit();
            }
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
        } else if (data.type === 'LEAVE') {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
        } else if (data.type === 'END') {
            // 세션 종료 메시지
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            // LiveKit 연결 해제
            if (this.room) {
                this.room.disconnect();
                this.room = null;
            }
        } else if (data.type === 'ERROR') {
            // 에러 메시지
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
        } else if (data.type === 'TALK' || !data.type) {
            // 일반 채팅 메시지 (type이 없거나 TALK)
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
        } else {
            // 알 수 없는 타입도 콜백으로 전달
            console.warn("[WebRTCService] Unknown message type:", data.type);
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
        }
    }

    private async connectLiveKit() {
        if (!this.sessionId) return;

        console.log("[WebRTCService] Connecting LiveKit...");

        try {
            // 1. Get Token
            const response = await fetch('/api/video/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId: Number(this.sessionId) })
            });

            if (!response.ok) throw new Error('Failed to fetch video token');

            const { url, token } = await response.json();

            // 2. Connect Room
            this.room = new Room();

            // Set up listeners
            this.room
                .on(RoomEvent.TrackSubscribed, (track: RemoteTrack, publication: RemoteTrackPublication, participant: RemoteParticipant) => this.handleTrackSubscribed(track, publication, participant))
                .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, publication: RemoteTrackPublication, participant: RemoteParticipant) => this.handleTrackUnsubscribed(track, publication, participant))
                .on(RoomEvent.Disconnected, () => console.log('LiveKit Disconnected'))
                .on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
                    console.log("[WebRTCService] Participant connected:", participant.identity);
                    if (this.onParticipantConnectedCallback) {
                        this.onParticipantConnectedCallback(participant.identity, participant.name || participant.identity);
                    }
                    // 참가자 연결 시 상태 동기화
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
                    console.log("[WebRTCService] Participant disconnected:", participant.identity);
                    if (this.onParticipantDisconnectedCallback) {
                        this.onParticipantDisconnectedCallback(participant.identity);
                    }
                })
                .on(RoomEvent.TrackMuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    // HTML의 syncRemoteUIFromParticipant 로직과 동일
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.TrackUnmuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    // HTML의 syncRemoteUIFromParticipant 로직과 동일
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.LocalTrackPublished, () => {
                    // 로컬 트랙 발행 시 상태 동기화
                    if (this.room?.localParticipant) {
                        this.syncParticipantState(this.room.localParticipant);
                    }
                })
                .on(RoomEvent.LocalTrackUnpublished, () => {
                    // 로컬 트랙 미발행 시 상태 동기화
                    if (this.room?.localParticipant) {
                        this.syncParticipantState(this.room.localParticipant);
                    }
                });

            await this.room.connect(url, token);
            console.log("[WebRTCService] LiveKit Room Connected");

            // ✅ HTML 로직과 동일: 로컬 참가자를 원격으로 만들지 않음
            // 혹시 과거 로직으로 만들어진 "participant-내identity" 타일 제거는 React에서 처리

            // 3. Publish Local Media (Camera/Mic) - HTML과 동일
            await this.room.localParticipant.setMicrophoneEnabled(true);
            await this.room.localParticipant.setCameraEnabled(true);

            // ✅ HTML 로직과 동일: 이미 연결된 참가자들의 트랙도 구독
            // room.connect() 후 이미 방에 있던 참가자들도 처리
            this.room.remoteParticipants.forEach((participant) => {
                console.log("[WebRTCService] Already connected participant found:", participant.identity);
                
                // 이미 연결된 참가자도 콜백 호출
                if (this.onParticipantConnectedCallback) {
                    this.onParticipantConnectedCallback(participant.identity, participant.name || participant.identity);
                }
                
                // 이미 연결된 참가자의 트랙도 구독
                participant.trackPublications.forEach((publication) => {
                    if (publication.isSubscribed && publication.track) {
                        // 이미 구독된 트랙이면 handleTrackSubscribed 호출
                        this.handleTrackSubscribed(
                            publication.track as RemoteTrack,
                            publication as RemoteTrackPublication,
                            participant
                        );
                    }
                });
                
                // 상태 동기화
                this.syncParticipantState(participant);
            });

        } catch (e) {
            console.error("[WebRTCService] LiveKit Connect Failed:", e);
        }
    }

    // ✅ HTML 로직과 동일: 참가자별 스트림 캐시 (중복 스트림 생성 방지)
    private participantStreamCache = new Map<string, MediaStream>();

    private handleTrackSubscribed(track: RemoteTrack, _publication: RemoteTrackPublication, participant: RemoteParticipant) {
        // ✅ HTML 로직과 동일: 로컬 트랙을 원격 처리하지 않음
        if (!this.room || participant.identity === this.room.localParticipant.identity) {
            return;
        }

        if (track.kind === Track.Kind.Video || track.kind === Track.Kind.Audio) {
            // ✅ HTML 로직과 동일: 참가자별로 통합된 스트림 생성 및 업데이트
            // HTML의 attachRemoteVideo/attachRemoteAudio와 동일한 로직
            if (this.onTrackCallback) {
                // 참가자의 모든 구독된 트랙을 하나의 스트림으로 통합
                const tracks: MediaStreamTrack[] = [];
                
                // Video 트랙 추가 (HTML의 attachRemoteVideo와 동일)
                participant.videoTrackPublications.forEach((pub) => {
                    if (pub.isSubscribed && pub.track) {
                        tracks.push(pub.track.mediaStreamTrack);
                    }
                });
                
                // Audio 트랙 추가 (HTML의 attachRemoteAudio와 동일)
                participant.audioTrackPublications.forEach((pub) => {
                    if (pub.isSubscribed && pub.track) {
                        tracks.push(pub.track.mediaStreamTrack);
                    }
                });
                
                // ✅ HTML 로직과 동일: 트랙이 있으면 스트림 생성 및 콜백 호출
                // 기존 스트림이 있으면 업데이트, 없으면 새로 생성
                if (tracks.length > 0) {
                    let stream = this.participantStreamCache.get(participant.identity);
                    
                    if (!stream) {
                        // 새 스트림 생성
                        stream = new MediaStream(tracks);
                        this.participantStreamCache.set(participant.identity, stream);
                    } else {
                        // 기존 스트림 업데이트 (모든 트랙 제거 후 새로 추가)
                        stream.getTracks().forEach(t => stream!.removeTrack(t));
                        tracks.forEach(t => stream!.addTrack(t));
                    }
                    
                    this.onTrackCallback(stream, participant.identity);
                }
            }
        }
    }

    private handleTrackUnsubscribed(_track: RemoteTrack, _publication: RemoteTrackPublication, participant: RemoteParticipant) {
        // ✅ HTML 로직과 동일: 트랙이 모두 제거되었는지 확인
        const hasVideo = Array.from(participant.videoTrackPublications.values()).some(pub => pub.isSubscribed && pub.track);
        const hasAudio = Array.from(participant.audioTrackPublications.values()).some(pub => pub.isSubscribed && pub.track);
        
        // 모든 트랙이 제거되었으면 스트림 제거
        if (!hasVideo && !hasAudio) {
            this.participantStreamCache.delete(participant.identity);
            if (this.onTrackRemovedCallback) {
                this.onTrackRemovedCallback(participant.identity);
            }
        } else {
            // 일부 트랙만 제거되었으면 스트림 업데이트
            if (this.onTrackCallback) {
                const tracks: MediaStreamTrack[] = [];
                
                participant.videoTrackPublications.forEach((pub) => {
                    if (pub.isSubscribed && pub.track) {
                        tracks.push(pub.track.mediaStreamTrack);
                    }
                });
                
                participant.audioTrackPublications.forEach((pub) => {
                    if (pub.isSubscribed && pub.track) {
                        tracks.push(pub.track.mediaStreamTrack);
                    }
                });
                
                if (tracks.length > 0) {
                    let stream = this.participantStreamCache.get(participant.identity);
                    if (stream) {
                        stream.getTracks().forEach(t => stream!.removeTrack(t));
                        tracks.forEach(t => stream!.addTrack(t));
                        this.onTrackCallback(stream, participant.identity);
                    }
                }
            }
        }
    }

    /**
     * HTML의 syncRemoteUIFromParticipant 로직과 동일
     * participant의 audioTrackPublications, videoTrackPublications를 확인하여 상태 동기화
     */
    private syncParticipantState(participant: Participant | RemoteParticipant) {
        if (!this.room || !this.onParticipantStateChangedCallback) return;

        // Audio 상태 확인 (HTML 로직과 동일)
        const audioPubs = Array.from(participant.audioTrackPublications.values());
        const audioPub = audioPubs[0];
        const micOn = !!(audioPub && !(audioPub as any).isMuted);

        // Video 상태 확인 (HTML 로직과 동일)
        const videoPubs = Array.from(participant.videoTrackPublications.values());
        const videoPub = videoPubs[0];
        const camOn = !!(videoPub && !(videoPub as any).isMuted);

        // 콜백 호출 (isMuted는 !micOn, isVideoOn은 camOn)
        this.onParticipantStateChangedCallback(participant.identity, !micOn, camOn);
    }
}

export const webrtcService = new WebRTCService();
