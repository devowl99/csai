import { SignalingService, SignalMessage } from './SignalingService';

export class MockSignalingService implements SignalingService {
    private channel: BroadcastChannel | null = null;
    private onSignalCallback: ((message: SignalMessage) => void) | null = null;
    private userId: string | null = null;

    async connect(roomId: string, userId: string, userName: string): Promise<void> {
        this.userId = userId;
        this.channel = new BroadcastChannel(`webrtc-room-${roomId}`);

        this.channel.onmessage = (event: MessageEvent<SignalMessage>) => {
            if (this.onSignalCallback) {
                // Filter out own messages naturally happens in BroadcastChannel, 
                // but explicit check is good if implementation changes.
                if (event.data.senderId !== this.userId) {
                    this.onSignalCallback(event.data);
                }
            }
        };

        console.log(`[MockSignaling] Connected to room ${roomId} as ${userId}`);
    }

    disconnect(): void {
        if (this.channel) {
            this.channel.close();
            this.channel = null;
        }
    }

    sendSignal(message: SignalMessage): void {
        if (!this.channel) return;

        // Simulate network delay
        setTimeout(() => {
            this.channel?.postMessage(message);
        }, 100);
    }

    onSignal(callback: (message: SignalMessage) => void): void {
        this.onSignalCallback = callback;
    }
}
