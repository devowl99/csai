import {
    Room,
    RoomEvent,
    RemoteParticipant,
    RemoteTrackPublication,
    RemoteTrack,
    Participant,
    Track,
} from 'livekit-client';
import SockJS from 'sockjs-client';
import Stomp from 'stompjs';

export class WebRTCService {
    private room: Room | null = null;
    private stompClient: any = null;

    // Callbacks
    private onTrackCallback:
        | ((stream: MediaStream, participantIdentity: string) => void)
        | null = null;
    private onTrackRemovedCallback: ((participantIdentity: string) => void) | null =
        null;
    private onChatMessageCallback: ((message: any) => void) | null = null;
    private onConnectionChangeCallback: ((connected: boolean) => void) | null =
        null;
    private onParticipantConnectedCallback:
        | ((participantIdentity: string, participantName: string) => void)
        | null = null;
    private onParticipantDisconnectedCallback:
        | ((participantIdentity: string) => void)
        | null = null;
    private onParticipantStateChangedCallback:
        | ((participantIdentity: string, isMuted: boolean, isVideoOn: boolean) => void)
        | null = null;
    private onLocalStreamCallback: ((stream: MediaStream | null) => void) | null = null;

    private userId: string = '';
    private userName: string = 'User';
    private sessionId: string | null = null;

    // State
    private isConnected = false;

    // ✅ LiveKit 연결 레이스 방지용
    private isVideoConnecting = false;
    private connectedVideoSessionId: string | null = null;

    // ✅ join 흐름(세션 생명주기) 식별자: leave 이후에 늦게 끝난 connect가 들어와도 무시
    private joinNonce = 0;

    constructor() {}

    public async initialize(localStream: MediaStream, userName: string = 'User'): Promise<void> {
        this.userName = userName;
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

    public onLocalStream(callback: (stream: MediaStream | null) => void): void {
        this.onLocalStreamCallback = callback;
    }

    /**
     * Join Room: Connect Chat(STOMP) first, then Video(LiveKit) triggers on ENTER.
     * ✅ HTML과 동일한 플로우를 React에서도 안정적으로 보장
     */
    public async joinRoom(sessionId: string): Promise<void> {
        // 이미 같은 세션에 연결되어 있으면 중복 방지
        if (this.isConnected && this.sessionId === sessionId) {
            console.log(`[WebRTCService] Already connected to session: ${sessionId}`);
            return;
        }

        // 새로운 join 생명주기 시작
        this.joinNonce += 1;
        const myNonce = this.joinNonce;

        // 이전 연결이 있으면 먼저 해제 (특히 STOMP)
        if (this.stompClient && this.stompClient.connected) {
            console.log(`[WebRTCService] Disconnecting previous STOMP connection`);
            try {
                // 구독 해제
                if ((this.stompClient as any).subscription) {
                    (this.stompClient as any).subscription.unsubscribe();
                    (this.stompClient as any).subscription = null;
                }
                this.stompClient.disconnect();
            } catch (_) {}
            this.stompClient = null;
            this.isConnected = false;
            if (this.onConnectionChangeCallback) this.onConnectionChangeCallback(false);
        }

        // 이전 LiveKit도 세션 바뀌면 정리
        await this.disconnectLiveKitSafely();

        this.sessionId = sessionId;
        console.log(`[WebRTCService] Joining session: ${sessionId}`);

        // 1) Connect Chat
        await this.connectChat(sessionId, myNonce);
        // ✅ connectLiveKit는 ENTER 수신 시만 호출
    }

    public leaveRoom(): void {
        // leave도 새로운 생명주기(이전 join의 비동기 완료를 무효화)
        this.joinNonce += 1;

        // Disconnect LiveKit
        try {
            if (this.room) {
                this.room.disconnect();
                this.room = null;
            }
        } catch (_) {}
        this.isVideoConnecting = false;
        this.connectedVideoSessionId = null;

        // Disconnect Chat (구독 해제 포함)
        if (this.stompClient) {
            try {
                if ((this.stompClient as any).subscription) {
                    (this.stompClient as any).subscription.unsubscribe();
                    (this.stompClient as any).subscription = null;
                }
                if (this.stompClient.connected) {
                    this.stompClient.disconnect();
                }
            } catch (_) {}
            this.stompClient = null;
        }

        // ✅ 스트림 캐시 초기화
        this.participantStreamCache.clear();

        const wasConnected = this.isConnected;
        this.isConnected = false;

        if (wasConnected && this.onConnectionChangeCallback) {
            this.onConnectionChangeCallback(false);
        }

        this.sessionId = null;
    }

    public toggleAudio(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setMicrophoneEnabled(enabled);
            // 로컬 상태 동기화
            this.syncParticipantState(this.room.localParticipant);
        }
    }

    public toggleVideo(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setCameraEnabled(enabled);
            // 로컬 상태 동기화
            this.syncParticipantState(this.room.localParticipant);
        }
    }

    public sendChatMessage(message: string): void {
        if (!this.stompClient || !this.isConnected) return;

        const payload = {
            sessionId: Number(this.sessionId),
            content: message,
            timestamp: new Date().toISOString(),
        };

        this.stompClient.send('/app/chat.send', {}, JSON.stringify(payload));
    }

    // --- Internal Logic ---

    private connectChat(sessionId: string, myNonce: number): Promise<void> {
        return new Promise((resolve, reject) => {
            // 이미 연결되어 있으면 중복 연결 방지
            if (this.stompClient && this.stompClient.connected) {
                console.log('[WebRTCService] STOMP already connected');
                resolve();
                return;
            }

            const socket = new SockJS('/ws/chat'); // ✅ vite/nginx proxy가 /ws -> backend 로 보내야 함
            this.stompClient = Stomp.over(socket);
            this.stompClient.debug = () => {}; // Disable verbose debug

            this.stompClient.connect(
                { sessionId: sessionId },
                () => {
                    // join 생명주기 체크: 이미 leave된 join이면 즉시 정리하고 resolve
                    if (myNonce !== this.joinNonce) {
                        console.warn('[WebRTCService] STOMP connected but joinNonce outdated. Disconnecting.');
                        try {
                            this.stompClient.disconnect();
                        } catch (_) {}
                        this.stompClient = null;
                        resolve();
                        return;
                    }

                    console.log('[WebRTCService] STOMP Connected');
                    this.isConnected = true;

                    if (this.onConnectionChangeCallback) {
                        this.onConnectionChangeCallback(true);
                    }

                    // Subscribe (백엔드가 구독 시 자동 ENTER broadcast)
                    const subscription = this.stompClient.subscribe(`/topic/room/${sessionId}`, (message: any) => {
                        const data = JSON.parse(message.body);
                        this.handleSocketMessage(data);
                    });

                    (this.stompClient as any).subscription = subscription;

                    // ✅ /app/chat.enter는 보내지 않음 (백엔드 subscribe listener가 ENTER 처리)
                    resolve();
                },
                (err: any) => {
                    console.error('STOMP Connection Error:', err);

                    this.isConnected = false;
                    if (this.onConnectionChangeCallback) {
                        this.onConnectionChangeCallback(false);
                    }

                    reject(err);
                }
            );
        });
    }

    private handleSocketMessage(data: any) {
        // console.log("[WebRTCService] Received STOMP message:", data);

        if (data.type === 'ENTER') {
            // ✅ ENTER가 오면 LiveKit 연결 1회만
            this.connectLiveKitOnce();

            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        if (data.type === 'LEAVE') {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        if (data.type === 'END') {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            // 세션 종료면 LiveKit 해제
            this.disconnectLiveKitSafely();
            return;
        }

        if (data.type === 'ERROR') {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        // 일반 채팅 메시지
        if (data.type === 'TALK' || !data.type) {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        console.warn('[WebRTCService] Unknown message type:', data.type);
        if (this.onChatMessageCallback) this.onChatMessageCallback(data);
    }

    private async connectLiveKitOnce() {
        // sessionId가 없으면 불가
        if (!this.sessionId) return;

        // 이미 room 있으면 중복 방지
        if (this.room) return;

        // 연결 중이면 중복 방지
        if (this.isVideoConnecting) return;

        // 이미 이 세션에서 영상 연결 완료했으면 방지
        if (this.connectedVideoSessionId === this.sessionId) return;

        this.isVideoConnecting = true;
        const myNonce = this.joinNonce;
        const mySessionId = this.sessionId;

        try {
            await this.connectLiveKit(myNonce);
            // ✅ 연결 완료 표시
            if (myNonce === this.joinNonce && this.sessionId === mySessionId) {
                this.connectedVideoSessionId = mySessionId;
            }
        } finally {
            this.isVideoConnecting = false;
        }
    }

    private async disconnectLiveKitSafely() {
        try {
            if (this.room) {
                this.room.disconnect();
            }
        } catch (_) {}
        this.room = null;
        this.isVideoConnecting = false;
        this.connectedVideoSessionId = null;
    }

    private async connectLiveKit(myNonce: number) {
        if (!this.sessionId) return;
        console.log('[WebRTCService] Connecting LiveKit...');

        try {
            // 1) Get Token (✅ 쿠키 기반이면 반드시 include)
            const response = await fetch('/api/video/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include', // ✅ 핵심 수정
                body: JSON.stringify({ sessionId: Number(this.sessionId) }),
            });

            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(`Failed to fetch video token (${response.status}) ${text}`);
            }

            const { url, token } = await response.json();

            // join 생명주기 체크: 이미 leave된 join이면 중단
            if (myNonce !== this.joinNonce) {
                console.warn('[WebRTCService] LiveKit token fetched but joinNonce outdated. Abort connect.');
                return;
            }

            // 2) Connect Room
            const room = new Room();
            this.room = room;

            room
                .on(RoomEvent.TrackSubscribed, (track: RemoteTrack, publication: RemoteTrackPublication, participant: RemoteParticipant) =>
                    this.handleTrackSubscribed(track, publication, participant)
                )
                .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, publication: RemoteTrackPublication, participant: RemoteParticipant) =>
                    this.handleTrackUnsubscribed(track, publication, participant)
                )
                .on(RoomEvent.Disconnected, (reason?: any) => {
                    console.log('[WebRTCService] LiveKit Disconnected:', reason);
                })
                .on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
                    // ✅ HTML과 동일: 로컬은 원격으로 만들지 않음
                    if (this.room && participant.identity === this.room.localParticipant.identity) return;

                    if (this.onParticipantConnectedCallback) {
                        this.onParticipantConnectedCallback(participant.identity, participant.name || participant.identity);
                    }

                    // ✅ 새 참가자의 track을 명시적으로 subscribe
                    // setSubscribed(true)를 호출하면 TrackSubscribed 이벤트가 발생하므로
                    // 이미 subscribe된 track만 즉시 처리하고, 나머지는 이벤트에 맡김
                    participant.trackPublications.forEach((publication) => {
                        // video/audio만 강제 subscribe 하고 싶으면 kind로 필터링 가능
                        const kind = publication.kind; // 'audio' | 'video' | 'data'
                        if (kind !== Track.Kind.Video && kind !== Track.Kind.Audio) return;

                        if (!publication.isSubscribed) {
                            publication.setSubscribed(true); // ✅ track 없어도 무조건 요청
                        }

                        // 이미 구독되어 있고 track도 있으면 즉시 반영(선택)
                        if (publication.isSubscribed && publication.track) {
                            this.handleTrackSubscribed(
                                publication.track as RemoteTrack,
                                publication as RemoteTrackPublication,
                                participant
                            );
                        }
                    });

                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
                    if (this.onParticipantDisconnectedCallback) {
                        this.onParticipantDisconnectedCallback(participant.identity);
                    }
                    // 캐시 정리
                    this.participantStreamCache.delete(participant.identity);
                })
                .on(RoomEvent.TrackMuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.TrackUnmuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.LocalTrackPublished, () => {
                    if (this.room?.localParticipant) {
                        this.syncParticipantState(this.room.localParticipant);
                        
                        // ✅ 로컬 track이 publish되면 localStream 업데이트 (모든 track 수집)
                        const videoTracks: MediaStreamTrack[] = [];
                        const audioTracks: MediaStreamTrack[] = [];
                        
                        this.room.localParticipant.videoTrackPublications.forEach((pub) => {
                            if (pub.track) {
                                videoTracks.push(pub.track.mediaStreamTrack);
                            }
                        });
                        
                        this.room.localParticipant.audioTrackPublications.forEach((pub) => {
                            if (pub.track) {
                                audioTracks.push(pub.track.mediaStreamTrack);
                            }
                        });
                        
                        if (videoTracks.length > 0 || audioTracks.length > 0) {
                            const stream = new MediaStream([...videoTracks, ...audioTracks]);
                            if (this.onLocalStreamCallback) {
                                this.onLocalStreamCallback(stream);
                            }
                        }
                    }
                })
                .on(RoomEvent.LocalTrackUnpublished, () => {
                    if (this.room?.localParticipant) {
                        this.syncParticipantState(this.room.localParticipant);
                        
                        // ✅ 로컬 track이 unpublish되면 localStream 업데이트
                        const videoTracks: MediaStreamTrack[] = [];
                        const audioTracks: MediaStreamTrack[] = [];
                        
                        this.room.localParticipant.videoTrackPublications.forEach((pub) => {
                            if (pub.track) {
                                videoTracks.push(pub.track.mediaStreamTrack);
                            }
                        });
                        
                        this.room.localParticipant.audioTrackPublications.forEach((pub) => {
                            if (pub.track) {
                                audioTracks.push(pub.track.mediaStreamTrack);
                            }
                        });
                        
                        if (videoTracks.length > 0 || audioTracks.length > 0) {
                            const stream = new MediaStream([...videoTracks, ...audioTracks]);
                            if (this.onLocalStreamCallback) {
                                this.onLocalStreamCallback(stream);
                            }
                        } else {
                            if (this.onLocalStreamCallback) {
                                this.onLocalStreamCallback(null);
                            }
                        }
                    }
                });

            await room.connect(url, token);

            // join 생명주기 체크: connect가 끝났는데 이미 leave된 join이면 바로 disconnect
            if (myNonce !== this.joinNonce) {
                console.warn('[WebRTCService] LiveKit connected but joinNonce outdated. Disconnect now.');
                try {
                    room.disconnect();
                } catch (_) {}
                if (this.room === room) this.room = null;
                return;
            }

            console.log('[WebRTCService] LiveKit Room Connected');

            // 3) Publish Local Media (Camera/Mic) - HTML과 동일
            await room.localParticipant.setMicrophoneEnabled(true);
            await room.localParticipant.setCameraEnabled(true);

            // 4) 이미 방에 있던 참가자 처리
            room.remoteParticipants.forEach((participant) => {
                if (participant.identity === room.localParticipant.identity) return;

                if (this.onParticipantConnectedCallback) {
                    this.onParticipantConnectedCallback(participant.identity, participant.name || participant.identity);
                }

                // ✅ 기존 참가자의 track도 명시적으로 subscribe
                // setSubscribed(true)를 호출하면 TrackSubscribed 이벤트가 발생하므로
                // 이미 subscribe된 track만 즉시 처리하고, 나머지는 이벤트에 맡김
                participant.trackPublications.forEach((publication) => {
                    // video/audio만 강제 subscribe 하고 싶으면 kind로 필터링 가능
                    const kind = publication.kind; // 'audio' | 'video' | 'data'
                    if (kind !== Track.Kind.Video && kind !== Track.Kind.Audio) return;

                    if (!publication.isSubscribed) {
                        publication.setSubscribed(true); // ✅ track 없어도 무조건 요청
                    }

                    // 이미 구독되어 있고 track도 있으면 즉시 반영(선택)
                    if (publication.isSubscribed && publication.track) {
                        this.handleTrackSubscribed(
                            publication.track as RemoteTrack,
                            publication as RemoteTrackPublication,
                            participant
                        );
                    }
                });

                this.syncParticipantState(participant);
            });

            // 로컬 상태도 콜백으로 즉시 반영 (UI 동기화용)
            this.syncParticipantState(room.localParticipant);

            // ✅ 초기 로컬 stream 설정 (이미 publish된 track이 있을 수 있음)
            const initialVideoTracks: MediaStreamTrack[] = [];
            const initialAudioTracks: MediaStreamTrack[] = [];
            
            room.localParticipant.videoTrackPublications.forEach((pub) => {
                if (pub.track) {
                    initialVideoTracks.push(pub.track.mediaStreamTrack);
                }
            });
            
            room.localParticipant.audioTrackPublications.forEach((pub) => {
                if (pub.track) {
                    initialAudioTracks.push(pub.track.mediaStreamTrack);
                }
            });
            
            if (initialVideoTracks.length > 0 || initialAudioTracks.length > 0) {
                const initialStream = new MediaStream([...initialVideoTracks, ...initialAudioTracks]);
                if (this.onLocalStreamCallback) {
                    this.onLocalStreamCallback(initialStream);
                }
            }
        } catch (e) {
            console.error('[WebRTCService] LiveKit Connect Failed:', e);
            // 실패 시 room 정리
            await this.disconnectLiveKitSafely();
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
            if (this.onTrackCallback) {
                const tracks: MediaStreamTrack[] = [];

                participant.videoTrackPublications.forEach((pub) => {
                    if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
                });

                participant.audioTrackPublications.forEach((pub) => {
                    if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
                });

                if (tracks.length > 0) {
                    let stream = this.participantStreamCache.get(participant.identity);

                    if (!stream) {
                        stream = new MediaStream(tracks);
                        this.participantStreamCache.set(participant.identity, stream);
                    } else {
                        stream.getTracks().forEach((t) => stream!.removeTrack(t));
                        tracks.forEach((t) => stream!.addTrack(t));
                    }

                    this.onTrackCallback(stream, participant.identity);
                }
            }
        }
    }

    private handleTrackUnsubscribed(_track: RemoteTrack, _publication: RemoteTrackPublication, participant: RemoteParticipant) {
        const hasVideo = Array.from(participant.videoTrackPublications.values()).some((pub) => pub.isSubscribed && pub.track);
        const hasAudio = Array.from(participant.audioTrackPublications.values()).some((pub) => pub.isSubscribed && pub.track);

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
                    if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
                });

                participant.audioTrackPublications.forEach((pub) => {
                    if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
                });

                if (tracks.length > 0) {
                    const stream = this.participantStreamCache.get(participant.identity);
                    if (stream) {
                        stream.getTracks().forEach((t) => stream!.removeTrack(t));
                        tracks.forEach((t) => stream!.addTrack(t));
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

        // 로컬은 room.localParticipant.identity가 있어야 함
        const identity = (participant as any).identity;

        const audioPubs = Array.from(participant.audioTrackPublications.values());
        const audioPub = audioPubs[0];
        const micOn = !!(audioPub && !(audioPub as any).isMuted);

        const videoPubs = Array.from(participant.videoTrackPublications.values());
        const videoPub = videoPubs[0];
        const camOn = !!(videoPub && !(videoPub as any).isMuted);

        this.onParticipantStateChangedCallback(identity, !micOn, camOn);
    }
}

export const webrtcService = new WebRTCService();
