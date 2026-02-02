export type SignalType = 'user-joined' | 'offer' | 'answer' | 'ice-candidate' | 'user-left' | 'chat-message';

export interface SignalMessage {
    type: SignalType;
    payload: any;
    senderId?: string;
    senderName?: string;
    targetId?: string;
}

export interface SignalingService {
    /**
     * Connect to the signaling channel for a specific room.
     */
    connect(roomId: string, userId: string, userName: string): Promise<void>;

    /**
     * Disconnect from the channel.
     */
    disconnect(): void;

    /**
     * Send a signal message.
     */
    sendSignal(message: SignalMessage): void;

    /**
     * Register a callback for receiving signals.
     */
    onSignal(callback: (message: SignalMessage) => void): void;
}
