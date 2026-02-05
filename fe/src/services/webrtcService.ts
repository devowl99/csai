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
    private onLocalStreamCallback: ((stream: MediaStream | null) => void) | null =
        null;

    private userId: string = "";
    private userName: string = "User";
    private sessionId: string | null = null;

    // State
    private isConnected = false;

    // ✅ LiveKit 연결 레이스 방지용
    private isVideoConnecting = false;
    private connectedVideoSessionId: string | null = null;

    // ✅ join 흐름(세션 생명주기) 식별자: leave 이후에 늦게 끝난 connect가 들어와도 무시
    private joinNonce = 0;

    constructor() {}

    public async initialize(
        _localStream: MediaStream,
        userName: string = "User"
    ): Promise<void> {
        this.userName = userName;
    }

    public onRemoteTrack(
        callback: (stream: MediaStream, participantIdentity: string) => void
    ): void {
        this.onTrackCallback = callback;
    }

    public onRemoteTrackRemoved(
        callback: (participantIdentity: string) => void
    ): void {
        this.onTrackRemovedCallback = callback;
    }

    public onChatMessage(callback: (message: any) => void): void {
        this.onChatMessageCallback = callback;
    }

    public onConnectionChange(callback: (connected: boolean) => void): void {
        this.onConnectionChangeCallback = callback;
    }

    public onParticipantConnected(
        callback: (participantIdentity: string, participantName: string) => void
    ): void {
        this.onParticipantConnectedCallback = callback;
    }

    public onParticipantDisconnected(
        callback: (participantIdentity: string) => void
    ): void {
        this.onParticipantDisconnectedCallback = callback;
    }

    public onParticipantStateChanged(
        callback: (participantIdentity: string, isMuted: boolean, isVideoOn: boolean) => void
    ): void {
        this.onParticipantStateChangedCallback = callback;
    }

    public onLocalStream(callback: (stream: MediaStream | null) => void): void {
        this.onLocalStreamCallback = callback;
    }

    /**
     * Join Room: Connect Chat(STOMP) first, then Video(LiveKit) triggers on ENTER.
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
            if (this.onConnectionChangeCallback) this.onConnectionChangeCallback(false);
        }

        // 이전 LiveKit 정리
        await this.disconnectLiveKitSafely();

        this.sessionId = sessionId;
        console.log(`[WebRTCService] Joining session: ${sessionId}`);

        // 1) Connect Chat
        await this.connectChat(sessionId, myNonce);
        // ✅ connectLiveKit는 ENTER 수신 시만 호출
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

        // STOMP disconnect (구독 해제 포함)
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

        // ✅ 캐시 정리
        this.participantStreamCache.clear();

        const wasConnected = this.isConnected;
        this.isConnected = false;
        if (wasConnected && this.onConnectionChangeCallback) {
            this.onConnectionChangeCallback(false);
        }

        this.sessionId = null;

        // 로컬 스트림도 끊어주고 싶으면 여기서 null 쏴도 됨(선택)
        if (this.onLocalStreamCallback) this.onLocalStreamCallback(null);
    }

    public toggleAudio(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setMicrophoneEnabled(enabled);
            this.syncParticipantState(this.room.localParticipant);
            // ✅ LocalTrackPublished/Unpublished 이벤트에서 localStream 갱신됨
        }
    }

    public toggleVideo(enabled: boolean): void {
        if (this.room?.localParticipant) {
            this.room.localParticipant.setCameraEnabled(enabled);
            this.syncParticipantState(this.room.localParticipant);
            // ✅ LocalTrackPublished/Unpublished 이벤트에서 localStream 갱신됨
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
                        console.warn(
                            "[WebRTCService] STOMP connected but joinNonce outdated. Disconnecting."
                        );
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
                    if (this.onConnectionChangeCallback) {
                        this.onConnectionChangeCallback(false);
                    }
                    reject(err);
                }
            );
        });
    }

    private handleSocketMessage(data: any) {
        if (data.type === "ENTER") {
            this.connectLiveKitOnce();
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        if (data.type === "LEAVE") {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        if (data.type === "END") {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            this.disconnectLiveKitSafely();
            return;
        }

        if (data.type === "ERROR") {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        if (data.type === "TALK" || !data.type) {
            if (this.onChatMessageCallback) this.onChatMessageCallback(data);
            return;
        }

        console.warn("[WebRTCService] Unknown message type:", data.type);
        if (this.onChatMessageCallback) this.onChatMessageCallback(data);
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

        // ✅ 캐시 정리
        this.participantStreamCache.clear();

        if (this.onLocalStreamCallback) this.onLocalStreamCallback(null);
    }

    private async connectLiveKit(myNonce: number) {
        if (!this.sessionId) return;
        console.log("[WebRTCService] Connecting LiveKit...");

        try {
            // 1) Get Token
            const response = await fetch("/api/video/token", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ sessionId: Number(this.sessionId) }),
            });

            if (!response.ok) {
                const text = await response.text().catch(() => "");
                throw new Error(
                    `Failed to fetch video token (${response.status}) ${text}`
                );
            }

            const { url, token } = await response.json();

            if (myNonce !== this.joinNonce) {
                console.warn(
                    "[WebRTCService] LiveKit token fetched but joinNonce outdated. Abort connect."
                );
                return;
            }

            // 2) Connect Room (✅ autoSubscribe 강제)
            const room = new Room();
            this.room = room;

            room
                // ✅ 디버깅 로그
                .on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
                    console.log(
                        "[LiveKit] TrackSubscribed",
                        participant.identity,
                        track.kind,
                        track.sid
                    );
                    this.handleTrackSubscribed(
                        track as RemoteTrack,
                        publication as RemoteTrackPublication,
                        participant as RemoteParticipant
                    );
                })
                .on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
                    console.log(
                        "[LiveKit] TrackUnsubscribed",
                        (participant as RemoteParticipant).identity,
                        (track as RemoteTrack).kind,
                        (track as RemoteTrack).sid
                    );
                    this.handleTrackUnsubscribed(
                        track as RemoteTrack,
                        publication as RemoteTrackPublication,
                        participant as RemoteParticipant
                    );
                })

                // ✅ 핵심: TrackPublished 시점에 subscribe 요청 (늦게 publish되는 케이스를 절대 놓치지 않음)
                .on(
                    RoomEvent.TrackPublished,
                    (publication: RemoteTrackPublication, participant: RemoteParticipant) => {
                        if (!this.room) return;
                        if (participant.identity === this.room.localParticipant.identity) return;

                        if (
                            publication.kind !== Track.Kind.Video &&
                            publication.kind !== Track.Kind.Audio
                        )
                            return;

                        console.log(
                            "[LiveKit] TrackPublished",
                            participant.identity,
                            publication.kind,
                            "subscribed?",
                            publication.isSubscribed
                        );

                        if (!publication.isSubscribed) {
                            publication.setSubscribed(true); // ✅ track 없어도 가능
                        }
                    }
                )
                .on(
                    RoomEvent.TrackUnpublished,
                    (publication: RemoteTrackPublication, participant: RemoteParticipant) => {
                        if (!this.room) return;
                        if (participant.identity === this.room.localParticipant.identity) return;

                        if (
                            publication.kind !== Track.Kind.Video &&
                            publication.kind !== Track.Kind.Audio
                        )
                            return;

                        console.log(
                            "[LiveKit] TrackUnpublished",
                            participant.identity,
                            publication.kind
                        );
                    }
                )

                .on(RoomEvent.Disconnected, (reason?: any) => {
                    console.log("[WebRTCService] LiveKit Disconnected:", reason);
                })

                .on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
                    if (this.room && participant.identity === this.room.localParticipant.identity)
                        return;

                    console.log("[LiveKit] ParticipantConnected:", participant.identity);

                    if (this.onParticipantConnectedCallback) {
                        this.onParticipantConnectedCallback(
                            participant.identity,
                            participant.name || participant.identity
                        );
                    }

                    // ✅ 여기서도 “현재 존재하는 publication”은 subscribe 요청 (있으면 좋고, 없어도 TrackPublished가 커버)
                    participant.trackPublications.forEach((publication) => {
                        if (
                            publication.kind !== Track.Kind.Video &&
                            publication.kind !== Track.Kind.Audio
                        )
                            return;

                        if (!publication.isSubscribed) {
                            publication.setSubscribed(true);
                        }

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
                    console.log("[LiveKit] ParticipantDisconnected:", participant.identity);
                    if (this.onParticipantDisconnectedCallback) {
                        this.onParticipantDisconnectedCallback(participant.identity);
                    }
                    this.participantStreamCache.delete(participant.identity);
                })

                .on(RoomEvent.TrackMuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    this.syncParticipantState(participant);
                })
                .on(RoomEvent.TrackUnmuted, (_pub: any, participant: Participant | RemoteParticipant) => {
                    this.syncParticipantState(participant);
                })

                // ✅ 로컬 트랙 publish/unpublish에 따라 로컬 스트림 교체 (문제2 해결 핵심)
                .on(RoomEvent.LocalTrackPublished, () => {
                    if (!this.room?.localParticipant) return;
                    this.syncParticipantState(this.room.localParticipant);
                    this.emitLocalStreamFromPublications();
                })
                .on(RoomEvent.LocalTrackUnpublished, () => {
                    if (!this.room?.localParticipant) return;
                    this.syncParticipantState(this.room.localParticipant);
                    this.emitLocalStreamFromPublications();
                });

            await room.connect(url, token, { autoSubscribe: true });

            if (myNonce !== this.joinNonce) {
                console.warn(
                    "[WebRTCService] LiveKit connected but joinNonce outdated. Disconnect now."
                );
                try {
                    room.disconnect();
                } catch (_) {}
                if (this.room === room) this.room = null;
                return;
            }

            console.log("[WebRTCService] LiveKit Room Connected");

            // 3) Publish Local Media
            await room.localParticipant.setMicrophoneEnabled(true);
            await room.localParticipant.setCameraEnabled(true);

            // 4) 이미 방에 있던 참가자들: publication subscribe 요청(있으면)
            room.remoteParticipants.forEach((participant) => {
                if (participant.identity === room.localParticipant.identity) return;

                if (this.onParticipantConnectedCallback) {
                    this.onParticipantConnectedCallback(
                        participant.identity,
                        participant.name || participant.identity
                    );
                }

                participant.trackPublications.forEach((publication) => {
                    if (
                        publication.kind !== Track.Kind.Video &&
                        publication.kind !== Track.Kind.Audio
                    )
                        return;

                    if (!publication.isSubscribed) {
                        publication.setSubscribed(true);
                    }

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

            // 로컬 상태 동기화 + 로컬 스트림 초기 반영
            this.syncParticipantState(room.localParticipant);
            this.emitLocalStreamFromPublications();
        } catch (e) {
            console.error("[WebRTCService] LiveKit Connect Failed:", e);
            await this.disconnectLiveKitSafely();
        }
    }

    // ✅ 참가자별 스트림 캐시 (stream 객체 동일성 유지)
    private participantStreamCache = new Map<string, MediaStream>();

    private handleTrackSubscribed(
        track: RemoteTrack,
        _publication: RemoteTrackPublication,
        participant: RemoteParticipant
    ) {
        if (!this.room || participant.identity === this.room.localParticipant.identity) {
            return;
        }

        if (track.kind !== Track.Kind.Video && track.kind !== Track.Kind.Audio) return;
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
            if (this.onTrackRemovedCallback) {
                this.onTrackRemovedCallback(participant.identity);
            }
        } else {
            // 일부만 제거: 남은 트랙으로 stream 업데이트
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
    }

    /**
     * ✅ 로컬 track publications 기준으로 local stream을 교체
     * - OFF → Unpublished, ON → Published(새 트랙) 대응
     */
    private emitLocalStreamFromPublications() {
        if (!this.room?.localParticipant) return;

        const videoTracks: MediaStreamTrack[] = [];
        const audioTracks: MediaStreamTrack[] = [];

        this.room.localParticipant.videoTrackPublications.forEach((pub) => {
            if (pub.track) videoTracks.push(pub.track.mediaStreamTrack);
        });
        this.room.localParticipant.audioTrackPublications.forEach((pub) => {
            if (pub.track) audioTracks.push(pub.track.mediaStreamTrack);
        });

        if (videoTracks.length === 0 && audioTracks.length === 0) {
            if (this.onLocalStreamCallback) this.onLocalStreamCallback(null);
            return;
        }

        // 필요하면 video-only로 내려도 되지만, 지금 구조에선 통째로 내려도 OK
        const stream = new MediaStream([...videoTracks, ...audioTracks]);
        if (this.onLocalStreamCallback) this.onLocalStreamCallback(stream);
    }

    /**
     * participant의 track publications를 확인하여 상태 동기화
     * onParticipantStateChanged(identity, muted, videoOn)
     */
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
