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
        | ((participantIdentity: string, isMuted: boolean, isVideoOn: boolean) => void)
        | null = null;

    private userName: string = "User";
    private sessionId: string | null = null;

    // State
    private isConnected = false;

    // ✅ LiveKit 연결 레이스 방지용
    private isVideoConnecting = false;
    private connectedVideoSessionId: string | null = null;

    // ✅ join 흐름(세션 생명주기) 식별자: leave 이후 늦게 끝난 connect를 무시
    private joinNonce = 0;

    constructor() {}

    public async initialize(_localStream: MediaStream, userName: string = "User"): Promise<void> {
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

    /**
     * Join Room: Chat(STOMP) 먼저 연결 → ENTER 수신 시 LiveKit 연결
     * ✅ StrictMode/재입장/레이스에 안전
     */
    public async joinRoom(sessionId: string): Promise<void> {
        if (this.isConnected && this.sessionId === sessionId) {
            console.log(`[WebRTCService] Already connected to session: ${sessionId}`);
            return;
        }

        // 새로운 join 생명주기 시작
        this.joinNonce += 1;
        const myNonce = this.joinNonce;

        // 이전 STOMP 정리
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
            if (this.onConnectionChangeCallback) this.onConnectionChangeCallback(false);
        }

        // 세션 바뀌면 LiveKit도 정리
        await this.disconnectLiveKitSafely();

        this.sessionId = sessionId;
        console.log(`[WebRTCService] Joining session: ${sessionId}`);

        await this.connectChat(sessionId, myNonce);
        // ✅ connectLiveKit는 ENTER 수신 시만 호출
    }

    public leaveRoom(): void {
        // leave도 새로운 생명주기 → 이전 join 비동기 완료 무효화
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

        // stream cache clear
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
            this.syncParticipantState(this.room.localParticipant);
        }
    }

    public toggleVideo(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setCameraEnabled(enabled);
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

        this.stompClient.send("/app/chat.send", {}, JSON.stringify(payload));
    }

    // --- internal ---

    private connectChat(sessionId: string, myNonce: number): Promise<void> {
        return new Promise((resolve, reject) => {
            if (this.stompClient && this.stompClient.connected) {
                console.log("[WebRTCService] STOMP already connected");
                resolve();
                return;
            }

            // ✅ /ws/chat 프록시가 잡혀있어야 함 (너는 nginx 처리 완료라고 했음)
            const socket = new SockJS("/ws/chat");
            this.stompClient = Stomp.over(socket);
            this.stompClient.debug = () => {};

            this.stompClient.connect(
                { sessionId: sessionId },
                () => {
                    // joinNonce outdated면 즉시 정리
                    if (myNonce !== this.joinNonce) {
                        console.warn("[WebRTCService] STOMP connected but joinNonce outdated. Disconnecting.");
                        try {
                            this.stompClient.disconnect();
                        } catch (_) {}
                        this.stompClient = null;
                        resolve();
                        return;
                    }

                    console.log("[WebRTCService] STOMP Connected");
                    this.isConnected = true;

                    if (this.onConnectionChangeCallback) {
                        this.onConnectionChangeCallback(true);
                    }

                    const subscription = this.stompClient.subscribe(`/topic/room/${sessionId}`, (message: any) => {
                        const data = JSON.parse(message.body);
                        this.handleSocketMessage(data);
                    });

                    (this.stompClient as any).subscription = subscription;

                    // ✅ subscribe만 해도 백엔드가 ENTER broadcast
                    resolve();
                },
                (err: any) => {
                    console.error("STOMP Connection Error:", err);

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
        if (data?.type === "ENTER") {
            // ✅ ENTER가 오면 LiveKit 연결은 1회만
            this.connectLiveKitOnce();
            this.onChatMessageCallback?.(data);
            return;
        }

        if (data?.type === "LEAVE") {
            this.onChatMessageCallback?.(data);
            return;
        }

        if (data?.type === "END") {
            this.onChatMessageCallback?.(data);
            this.disconnectLiveKitSafely();
            return;
        }

        if (data?.type === "ERROR") {
            this.onChatMessageCallback?.(data);
            return;
        }

        // 일반 채팅(type이 없거나 TALK)
        if (data?.type === "TALK" || !data?.type) {
            this.onChatMessageCallback?.(data);
            return;
        }

        console.warn("[WebRTCService] Unknown message type:", data?.type);
        this.onChatMessageCallback?.(data);
    }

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
    }

    private async connectLiveKit(myNonce: number) {
        if (!this.sessionId) return;
        console.log("[WebRTCService] Connecting LiveKit...");

        try {
            // ✅ 쿠키 기반 인증이면 include 필수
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

            const room = new Room();
            this.room = room;

            room
                .on(RoomEvent.TrackSubscribed, (track: RemoteTrack, pub: RemoteTrackPublication, p: RemoteParticipant) =>
                    this.handleTrackSubscribed(track, pub, p)
                )
                .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, pub: RemoteTrackPublication, p: RemoteParticipant) =>
                    this.handleTrackUnsubscribed(track, pub, p)
                )
                .on(RoomEvent.Disconnected, (reason?: any) => {
                    console.log("[WebRTCService] LiveKit Disconnected:", reason);
                })
                .on(RoomEvent.ParticipantConnected, (p: RemoteParticipant) => {
                    if (this.room && p.identity === this.room.localParticipant.identity) return;
                    this.onParticipantConnectedCallback?.(p.identity, p.name || p.identity);
                    this.syncParticipantState(p);
                })
                .on(RoomEvent.ParticipantDisconnected, (p: RemoteParticipant) => {
                    this.onParticipantDisconnectedCallback?.(p.identity);
                    this.participantStreamCache.delete(p.identity);
                })
                .on(RoomEvent.TrackMuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.TrackUnmuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.LocalTrackPublished, () => {
                    if (this.room?.localParticipant) this.syncParticipantState(this.room.localParticipant);
                })
                .on(RoomEvent.LocalTrackUnpublished, () => {
                    if (this.room?.localParticipant) this.syncParticipantState(this.room.localParticipant);
                });

            await room.connect(url, token);

            if (myNonce !== this.joinNonce) {
                console.warn("[WebRTCService] LiveKit connected but joinNonce outdated. Disconnect now.");
                try {
                    room.disconnect();
                } catch (_) {}
                if (this.room === room) this.room = null;
                return;
            }

            console.log("[WebRTCService] LiveKit Room Connected");

            await room.localParticipant.setMicrophoneEnabled(true);
            await room.localParticipant.setCameraEnabled(true);

            room.remoteParticipants.forEach((p) => {
                if (p.identity === room.localParticipant.identity) return;

                this.onParticipantConnectedCallback?.(p.identity, p.name || p.identity);

                p.trackPublications.forEach((publication) => {
                    if (publication.isSubscribed && publication.track) {
                        this.handleTrackSubscribed(publication.track as RemoteTrack, publication as RemoteTrackPublication, p);
                    }
                });

                this.syncParticipantState(p);
            });

            this.syncParticipantState(room.localParticipant);
        } catch (e) {
            console.error("[WebRTCService] LiveKit Connect Failed:", e);
            await this.disconnectLiveKitSafely();
        }
    }

    // ✅ 참가자별 스트림 캐시
    private participantStreamCache = new Map<string, MediaStream>();

    private handleTrackSubscribed(track: RemoteTrack, _pub: RemoteTrackPublication, participant: RemoteParticipant) {
        if (!this.room || participant.identity === this.room.localParticipant.identity) return;

        if (track.kind === Track.Kind.Video || track.kind === Track.Kind.Audio) {
            if (!this.onTrackCallback) return;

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
                stream.getTracks().forEach((t) => stream!.removeTrack(t));
                tracks.forEach((t) => stream!.addTrack(t));
            }

            this.onTrackCallback(stream, participant.identity);
        }
    }

    private handleTrackUnsubscribed(_track: RemoteTrack, _pub: RemoteTrackPublication, participant: RemoteParticipant) {
        const hasVideo = Array.from(participant.videoTrackPublications.values()).some((p) => p.isSubscribed && p.track);
        const hasAudio = Array.from(participant.audioTrackPublications.values()).some((p) => p.isSubscribed && p.track);

        if (!hasVideo && !hasAudio) {
            this.participantStreamCache.delete(participant.identity);
            this.onTrackRemovedCallback?.(participant.identity);
            return;
        }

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
        if (!stream) return;

        stream.getTracks().forEach((t) => stream!.removeTrack(t));
        tracks.forEach((t) => stream!.addTrack(t));

        this.onTrackCallback(stream, participant.identity);
    }

    private syncParticipantState(participant: Participant | RemoteParticipant) {
        if (!this.room || !this.onParticipantStateChangedCallback) return;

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
