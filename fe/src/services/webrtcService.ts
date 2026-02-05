import {
    Room,
    RoomEvent,
    RemoteParticipant,
    RemoteTrackPublication,
    RemoteTrack,
    Participant,
    Track,
} from "livekit-client";
import SockJS from "sockjs-client";
import Stomp from "stompjs";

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
        | ((
        participantIdentity: string,
        isMuted: boolean,
        isVideoOn: boolean
    ) => void)
        | null = null;
    private onLocalStreamCallback: ((stream: MediaStream | null) => void) | null =
        null;

    private userName: string = "User";
    private sessionId: string | null = null;

    // State
    private isConnected = false;

    // LiveKit 연결 레이스 방지용
    private isVideoConnecting = false;
    private connectedVideoSessionId: string | null = null;

    // join 흐름 nonce
    private joinNonce = 0;

    constructor() {}

    public async initialize(_localStream: MediaStream, userName: string = "User") {
        this.userName = userName;
    }

    public onRemoteTrack(
        callback: (stream: MediaStream, participantIdentity: string) => void
    ) {
        this.onTrackCallback = callback;
    }

    public onRemoteTrackRemoved(callback: (participantIdentity: string) => void) {
        this.onTrackRemovedCallback = callback;
    }

    public onChatMessage(callback: (message: any) => void) {
        this.onChatMessageCallback = callback;
    }

    public onConnectionChange(callback: (connected: boolean) => void) {
        this.onConnectionChangeCallback = callback;
    }

    public onParticipantConnected(
        callback: (participantIdentity: string, participantName: string) => void
    ) {
        this.onParticipantConnectedCallback = callback;
    }

    public onParticipantDisconnected(callback: (participantIdentity: string) => void) {
        this.onParticipantDisconnectedCallback = callback;
    }

    public onParticipantStateChanged(
        callback: (
            participantIdentity: string,
            isMuted: boolean,
            isVideoOn: boolean
        ) => void
    ) {
        this.onParticipantStateChangedCallback = callback;
    }

    public onLocalStream(callback: (stream: MediaStream | null) => void) {
        this.onLocalStreamCallback = callback;
    }

    /**
     * Join Room: STOMP 먼저 연결하고 ENTER 메시지 수신 시 LiveKit 연결
     */
    public async joinRoom(sessionId: string): Promise<void> {
        if (this.isConnected && this.sessionId === sessionId) {
            console.log(`[WebRTCService] Already connected to session: ${sessionId}`);
            return;
        }

        this.joinNonce += 1;
        const myNonce = this.joinNonce;

        // 이전 STOMP 연결 정리
        if (this.stompClient && this.stompClient.connected) {
            console.log(`[WebRTCService] Disconnecting previous STOMP connection`);
            try {
                if ((this.stompClient as any).subscription) {
                    (this.stompClient as any).subscription.unsubscribe();
                    (this.stompClient as any).subscription = null;
                }
                this.stompClient.disconnect();
            } catch (_) {}
            this.stompClient = null;
            this.isConnected = false;
            this.onConnectionChangeCallback?.(false);
        }

        // 이전 LiveKit 정리
        await this.disconnectLiveKitSafely();

        this.sessionId = sessionId;
        console.log(`[WebRTCService] Joining session: ${sessionId}`);

        // 1) Connect Chat
        await this.connectChat(sessionId, myNonce);
        // 2) LiveKit은 ENTER 수신 시 connectLiveKitOnce() 호출
    }

    public leaveRoom(): void {
        this.joinNonce += 1;

        // LiveKit disconnect
        try {
            if (this.room) {
                this.room.disconnect();
                this.room = null;
            }
        } catch (_) {}
        this.isVideoConnecting = false;
        this.connectedVideoSessionId = null;

        // STOMP disconnect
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

        // cache 정리
        this.participantStreamCache.clear();

        const wasConnected = this.isConnected;
        this.isConnected = false;
        if (wasConnected) this.onConnectionChangeCallback?.(false);

        this.sessionId = null;
        this.onLocalStreamCallback?.(null);
    }

    public toggleAudio(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setMicrophoneEnabled(enabled);
            this.syncParticipantState(this.room.localParticipant);
            // 로컬 스트림은 LocalTrackPublished/Unpublished에서 갱신됨
        }
    }

    public toggleVideo(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setCameraEnabled(enabled);
            this.syncParticipantState(this.room.localParticipant);
            // 로컬 스트림은 LocalTrackPublished/Unpublished에서 갱신됨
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

    /* ------------------- STOMP ------------------- */

    private connectChat(sessionId: string, myNonce: number): Promise<void> {
        return new Promise((resolve, reject) => {
            if (this.stompClient && this.stompClient.connected) {
                console.log("[WebRTCService] STOMP already connected");
                resolve();
                return;
            }

            const socket = new SockJS("/ws/chat");
            this.stompClient = Stomp.over(socket);
            this.stompClient.debug = () => {};

            this.stompClient.connect(
                { sessionId: sessionId },
                () => {
                    if (myNonce !== this.joinNonce) {
                        console.warn("[WebRTCService] STOMP connected but joinNonce outdated. Disconnecting.");
                        try { this.stompClient.disconnect(); } catch (_) {}
                        this.stompClient = null;
                        resolve();
                        return;
                    }

                    console.log("[WebRTCService] STOMP Connected");
                    this.isConnected = true;
                    this.onConnectionChangeCallback?.(true);

                    const subscription = this.stompClient.subscribe(
                        `/topic/room/${sessionId}`,
                        (message: any) => {
                            const data = JSON.parse(message.body);
                            this.handleSocketMessage(data);
                        }
                    );

                    (this.stompClient as any).subscription = subscription;
                    resolve();
                },
                (err: any) => {
                    console.error("STOMP Connection Error:", err);
                    this.isConnected = false;
                    this.onConnectionChangeCallback?.(false);
                    reject(err);
                }
            );
        });
    }

    private handleSocketMessage(data: any) {
        if (data.type === "ENTER") {
            // ✅ ENTER 받을 때 LiveKit 연결
            this.connectLiveKitOnce();
            this.onChatMessageCallback?.(data);
            return;
        }
        if (data.type === "LEAVE") {
            this.onChatMessageCallback?.(data);
            return;
        }
        if (data.type === "END") {
            this.onChatMessageCallback?.(data);
            this.disconnectLiveKitSafely();
            return;
        }
        if (data.type === "ERROR") {
            this.onChatMessageCallback?.(data);
            return;
        }
        if (data.type === "TALK" || !data.type) {
            this.onChatMessageCallback?.(data);
            return;
        }

        console.warn("[WebRTCService] Unknown message type:", data.type);
        this.onChatMessageCallback?.(data);
    }

    /* ------------------- LiveKit ------------------- */

    private async connectLiveKitOnce() {
        if (!this.sessionId) return;
        if (this.room) return;
        if (this.isVideoConnecting) return;
        if (this.connectedVideoSessionId === this.sessionId) return;

        this.isVideoConnecting = true;
        const myNonce = this.joinNonce;
        const mySessionId = this.sessionId;

        try {
            await this.connectLiveKit(myNonce);
            if (myNonce === this.joinNonce && this.sessionId === mySessionId) {
                this.connectedVideoSessionId = mySessionId;
            }
        } finally {
            this.isVideoConnecting = false;
        }
    }

    private async disconnectLiveKitSafely() {
        try {
            if (this.room) this.room.disconnect();
        } catch (_) {}
        this.room = null;
        this.isVideoConnecting = false;
        this.connectedVideoSessionId = null;

        this.participantStreamCache.clear();
        this.onLocalStreamCallback?.(null);
    }

    private async connectLiveKit(myNonce: number) {
        if (!this.sessionId) return;
        console.log("[WebRTCService] Connecting LiveKit...");

        try {
            // 1) token 요청
            const response = await fetch("/api/video/token", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ sessionId: Number(this.sessionId) }),
            });

            if (!response.ok) {
                const text = await response.text().catch(() => "");
                throw new Error(`Failed to fetch video token (${response.status}) ${text}`);
            }

            const { url, token } = await response.json();

            if (myNonce !== this.joinNonce) {
                console.warn("[WebRTCService] LiveKit token fetched but joinNonce outdated. Abort connect.");
                return;
            }

            // 2) connect
            const room = new Room();
            this.room = room;

            room
                .on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
                    console.log("[LiveKit] TrackSubscribed", participant.identity, track.kind, track.sid);
                    this.handleTrackSubscribed(
                        track as RemoteTrack,
                        publication as RemoteTrackPublication,
                        participant as RemoteParticipant
                    );
                })
                .on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
                    console.log("[LiveKit] TrackUnsubscribed", participant.identity, track.kind, track.sid);
                    this.handleTrackUnsubscribed(
                        track as RemoteTrack,
                        publication as RemoteTrackPublication,
                        participant as RemoteParticipant
                    );
                })
                // ✅ (선택) 늦게 publish되는 케이스 대응: TrackPublished에서만 subscribe 요청
                .on(RoomEvent.TrackPublished, (publication, participant) => {
                    if (!this.room) return;
                    if (participant.identity === this.room.localParticipant.identity) return;

                    if (publication.kind !== Track.Kind.Video && publication.kind !== Track.Kind.Audio) return;

                    console.log(
                        "[LiveKit] TrackPublished",
                        participant.identity,
                        publication.kind,
                        "subscribed?",
                        publication.isSubscribed
                    );

                    if (!publication.isSubscribed) {
                        publication.setSubscribed(true);
                    } else if (publication.track) {
                        this.handleTrackSubscribed(
                            publication.track as RemoteTrack,
                            publication as RemoteTrackPublication,
                            participant
                        );
                    }
                })
                .on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
                    if (this.room && participant.identity === this.room.localParticipant.identity) return;

                    console.log("[LiveKit] ParticipantConnected:", participant.identity);

                    this.onParticipantConnectedCallback?.(
                        participant.identity,
                        participant.name || participant.identity
                    );

                    // ✅ 새로운 참가자의 기존 track도 subscribe 요청
                    participant.trackPublications.forEach((publication) => {
                        if (publication.kind !== Track.Kind.Video && publication.kind !== Track.Kind.Audio) return;
                        
                        if (!publication.isSubscribed) {
                            publication.setSubscribed(true);
                            // setSubscribed(true) 후 TrackSubscribed 이벤트에서 처리됨
                        } else if (publication.isSubscribed && publication.track) {
                            // 이미 subscribed이고 track이 있으면 바로 처리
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
                    console.log("[LiveKit] ParticipantDisconnected:", participant.identity);
                    this.onParticipantDisconnectedCallback?.(participant.identity);
                    this.participantStreamCache.delete(participant.identity);
                })
                .on(RoomEvent.TrackMuted, (_pub, participant) => this.syncParticipantState(participant))
                .on(RoomEvent.TrackUnmuted, (_pub, participant) => this.syncParticipantState(participant))
                .on(RoomEvent.LocalTrackPublished, () => {
                    if (!this.room?.localParticipant) return;
                    this.syncParticipantState(this.room.localParticipant);
                    setTimeout(() => this.emitLocalStreamFromPublications(), 50);
                })
                .on(RoomEvent.LocalTrackUnpublished, () => {
                    if (!this.room?.localParticipant) return;
                    this.syncParticipantState(this.room.localParticipant);
                    this.emitLocalStreamFromPublications();
                })
                .on(RoomEvent.Disconnected, (reason?: any) => {
                    console.log("[WebRTCService] LiveKit Disconnected:", reason);
                });

            await room.connect(url, token, { autoSubscribe: true });

            if (myNonce !== this.joinNonce) {
                console.warn("[WebRTCService] LiveKit connected but joinNonce outdated. Disconnect now.");
                try { room.disconnect(); } catch (_) {}
                if (this.room === room) this.room = null;
                return;
            }

            console.log("[WebRTCService] LiveKit Room Connected");

            // 3) 로컬 publish
            await room.localParticipant.setMicrophoneEnabled(true);
            await room.localParticipant.setCameraEnabled(true);

            // 4) 이미 존재하던 참가자들: track subscribe 요청
            // ⚠️ autoSubscribe: true가 있어도 명시적으로 subscribe해야 보장됨
            room.remoteParticipants.forEach((participant) => {
                if (participant.identity === room.localParticipant.identity) return;
                
                this.onParticipantConnectedCallback?.(
                    participant.identity,
                    participant.name || participant.identity
                );
                
                // ✅ 기존 참가자들의 track을 subscribe 요청
                participant.trackPublications.forEach((publication) => {
                    if (publication.kind !== Track.Kind.Video && publication.kind !== Track.Kind.Audio) return;
                    
                    if (!publication.isSubscribed) {
                        publication.setSubscribed(true);
                        // setSubscribed(true) 후 TrackSubscribed 이벤트에서 처리됨
                    } else if (publication.isSubscribed && publication.track) {
                        // 이미 subscribed이고 track이 있으면 바로 처리
                        this.handleTrackSubscribed(
                            publication.track as RemoteTrack,
                            publication as RemoteTrackPublication,
                            participant
                        );
                    }
                });
                
                this.syncParticipantState(participant);
            });

            // 로컬 상태/스트림 초기화
            this.syncParticipantState(room.localParticipant);
            this.emitLocalStreamFromPublications();
        } catch (e) {
            console.error("[WebRTCService] LiveKit Connect Failed:", e);
            await this.disconnectLiveKitSafely();
        }
    }

    // ✅ 참가자별 stream cache (identity -> MediaStream)
    private participantStreamCache = new Map<string, MediaStream>();

    private handleTrackSubscribed(
        _track: RemoteTrack,
        _publication: RemoteTrackPublication,
        participant: RemoteParticipant
    ) {
        if (!this.room) return;
        if (participant.identity === this.room.localParticipant.identity) return;
        if (!this.onTrackCallback) return;

        // participant의 "현재 살아있는" subscribed track들을 모두 모아서 스트림 구성
        const tracks: MediaStreamTrack[] = [];

        participant.videoTrackPublications.forEach((pub) => {
            if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
        });
        participant.audioTrackPublications.forEach((pub) => {
            if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
        });

        if (tracks.length === 0) return;

        let stream = this.participantStreamCache.get(participant.identity);
        if (!stream) {
            stream = new MediaStream(tracks);
            this.participantStreamCache.set(participant.identity, stream);
        } else {
            // ✅ 같은 stream 객체를 유지하면서 내부 트랙만 교체
            stream.getTracks().forEach((t) => stream!.removeTrack(t));
            tracks.forEach((t) => stream!.addTrack(t));
        }

        this.onTrackCallback(stream, participant.identity);
    }

    private handleTrackUnsubscribed(
        _track: RemoteTrack,
        _publication: RemoteTrackPublication,
        participant: RemoteParticipant
    ) {
        const hasVideo = Array.from(participant.videoTrackPublications.values()).some(
            (pub) => pub.isSubscribed && pub.track
        );
        const hasAudio = Array.from(participant.audioTrackPublications.values()).some(
            (pub) => pub.isSubscribed && pub.track
        );

        if (!hasVideo && !hasAudio) {
            this.participantStreamCache.delete(participant.identity);
            this.onTrackRemovedCallback?.(participant.identity);
            return;
        }

        // 일부만 남은 경우: 남은 트랙으로 stream 업데이트
        if (!this.onTrackCallback) return;

        const tracks: MediaStreamTrack[] = [];
        participant.videoTrackPublications.forEach((pub) => {
            if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
        });
        participant.audioTrackPublications.forEach((pub) => {
            if (pub.isSubscribed && pub.track) tracks.push(pub.track.mediaStreamTrack);
        });

        if (tracks.length === 0) return;

        const stream = this.participantStreamCache.get(participant.identity);
        if (stream) {
            stream.getTracks().forEach((t) => stream!.removeTrack(t));
            tracks.forEach((t) => stream!.addTrack(t));
            this.onTrackCallback(stream, participant.identity);
        }
    }

    /**
     * ✅ local track publications 기준으로 local stream 갱신
     */
    private emitLocalStreamFromPublications() {
        if (!this.room?.localParticipant) return;

        const videoTracks: MediaStreamTrack[] = [];
        const audioTracks: MediaStreamTrack[] = [];

        let videoPub = Array.from(this.room.localParticipant.videoTrackPublications.values()).find(
            (pub) => pub.track && !pub.isMuted
        );
        if (!videoPub) {
            videoPub = Array.from(this.room.localParticipant.videoTrackPublications.values()).find(
                (pub) => pub.track
            );
        }
        if (videoPub?.track) videoTracks.push(videoPub.track.mediaStreamTrack);

        let audioPub = Array.from(this.room.localParticipant.audioTrackPublications.values()).find(
            (pub) => pub.track && !pub.isMuted
        );
        if (!audioPub) {
            audioPub = Array.from(this.room.localParticipant.audioTrackPublications.values()).find(
                (pub) => pub.track
            );
        }
        if (audioPub?.track) audioTracks.push(audioPub.track.mediaStreamTrack);

        if (videoTracks.length === 0 && audioTracks.length === 0) {
            this.onLocalStreamCallback?.(null);
            return;
        }

        const stream = new MediaStream([...videoTracks, ...audioTracks]);
        this.onLocalStreamCallback?.(stream);
    }

    /**
     * participant의 track publications를 확인하여 상태 동기화
     */
    private syncParticipantState(participant: Participant | RemoteParticipant) {
        if (!this.room || !this.onParticipantStateChangedCallback) return;

        const identity = (participant as any).identity;

        const audioPubs = Array.from((participant as any).audioTrackPublications.values());
        const audioPub = audioPubs[0];
        const micOn = !!(audioPub && !(audioPub as any).isMuted);

        const videoPubs = Array.from((participant as any).videoTrackPublications.values());
        const videoPub = videoPubs[0];
        const camOn = !!(videoPub && !(videoPub as any).isMuted);

        this.onParticipantStateChangedCallback(identity, !micOn, camOn);
    }
}

export const webrtcService = new WebRTCService();
