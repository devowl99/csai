import { apiGet, apiPost } from '@/lib/api';
import { config } from '@/config';

// ============================================
// Mock 데이터
// ============================================

const MOCK_FEEDBACK = {
    score: 85,
    strengths: ['명확한 답변', '논리적 구성'],
    improvements: ['좀 더 구체적인 예시 필요', '말 속도 조절'],
    transcript: '모의 면접 음성 텍스트 변환 결과...',
};

// ============================================
// AI API 서비스
// ============================================

export const aiService = {
    /**
     * AI 주제 생성 요청
     * POST /api/groups/{groupId}/topics
     */
    async generateTopics(groupId: number): Promise<void> {
        return apiPost<void>(`/api/groups/${groupId}/topics`);
    },

    /**
     * AI 주제 1개 소비
     * POST /api/groups/{groupId}/topics/consume
     */
    async consumeTopic(groupId: number): Promise<{ topicId: number; content: string }> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 500));
            return { topicId: 101, content: "Mock Topic: Explain DI in Spring" };
        }
        return apiPost<{ topicId: number; content: string }>(`/api/groups/${groupId}/topics/consume`);
    },

    /**
     * AI 질문 생성 요청
     * POST /api/groups/{groupId}/questions
     */
    async generateQuestions(groupId: number): Promise<void> {
        return apiPost<void>(`/api/groups/${groupId}/questions`);
    },

    /**
     * AI 질문 소비
     */
    async consumeQuestion(groupId: number): Promise<{ questionId: number; content: string }> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 500));
            return { questionId: 202, content: "Mock Question: What is N+1 problem?" };
        }
        return apiPost<{ questionId: number; content: string }>(`/api/groups/${groupId}/questions/consume`);
    },

    /**
     * [New] STT WebSocket 연결
     * AI 서버의 WebSocket 엔드포인트에 접속하여 오디오 스트림을 전송할 준비를 합니다.
     * @param roomId - 방 ID
     * @param participantId - 참가자 ID
     * @returns WebSocket 객체
     */

    // 믹싱 레코더 인스턴스 생성 헬퍼
    createMixedRecorder(groupId: string, sessionId: string) {
        return new TeamLeadMixedRecorder(config.api.aiUrl, groupId, sessionId);
    },
    
    connectSTT(roomId: string, participantId: string): WebSocket {
        const baseUrl = config.api.aiUrl; // Jenkins에서 주입된 ngrok 주소
        if (!baseUrl) {
            throw new Error("AI Server URL(VITE_AI_API_URL) is not defined.");
        }
    
        // http(s)를 ws(s)로 변환
        const wsBase = baseUrl.replace(/^http/, 'ws'); 
        // 서버 websocket_endpoint의 query_params.get 이름과 일치시킴
        const url = `${wsBase}/ws/stt?groupId=${roomId}&sessionId=${participantId}`;
        
        console.log(`[aiService] Connecting to STT: ${url}`);
        return new WebSocket(url);
    },

    /**
     * [New] 면접 분석 요청 (AI 서버 직접 호출)
     * 면접 종료 시 호출하여 분석을 시작하고 결과를 받아옵니다.
     * POST {AI_URL}/api/rooms/{room_id}/analyze
     */
    async analyzeRoom(roomId: string): Promise<any> {
        const url = `${config.api.aiUrl}/api/rooms/${roomId}/analyze`;
        console.log(`[aiService] Requesting analysis: ${url}`);

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            if (!response.ok) {
                throw new Error(`Analysis failed: ${response.statusText}`);
            }
            return await response.json();
        } catch (error) {
            console.error("[aiService] Analyze Error:", error);
            // Fallback for demo if AI offline
            if (config.features.useMockData) {
                return { status: "queued", job_id: "mock-job-id" };
            }
            throw error;
        }
    },

    /**
     * [Future] 분석 결과 저장 (Backend API)
     * Backend에 리포트 저장 API가 생기면 이곳을 구현합니다.
     */
    async saveReport(reportData: any): Promise<void> {
        // [Backend Placeholder] 백엔드에 리포트 저장 API가 아직 없음
        console.log("====================================");
        console.log("[aiService] Report data ready to save (Simulated):");
        console.log(JSON.stringify(reportData, null, 2));
        console.log("====================================");

        // await apiPost('/api/reports', reportData); 
        return Promise.resolve();
    },

    /**
     * 면접 피드백 분석 (Legacy/Mock)
     */
    async getFeedback(interviewId: string): Promise<typeof MOCK_FEEDBACK> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 800));
            return MOCK_FEEDBACK;
        }
        return apiGet(`/api/ai/feedback/${interviewId}`);
    },
};


// services/aiService.ts 에 추가 또는 통합

/**
 * TeamLeadMixedRecorder
 * 모든 참여자의 음성을 믹싱하여 STT 서버로 전송하는 클래스
 */
export class TeamLeadMixedRecorder {
    private wsUrl: string;
    private ws: WebSocket | null = null;
    private audioCtx: AudioContext | null = null;
    private dest: MediaStreamAudioDestinationNode | null = null;
    private mediaRecorder: MediaRecorder | null = null;
    private sources: Map<string, { sourceNode: MediaStreamAudioSourceNode; gainNode: GainNode }> = new Map();
    private _started = false;
    private chunkInterval: number = 3000;
    private loopTimer: any = null; // 타이머 관리를 위한 변수

    constructor(wsBaseUrl: string, groupId: string, sessionId: string) {
        if (!wsBaseUrl) {
            wsBaseUrl = "https://1ef6-211-192-252-16.ngrok-free.app"; 
        }
        const protocol = 'wss';
        const cleanBase = wsBaseUrl.replace(/^https?:\/\//, '');
        this.wsUrl = `${protocol}://${cleanBase}/ws/stt?groupId=${groupId}&sessionId=${sessionId}`;
    }

    async start({ order, question }: { order: number; question: string }) {
        if (this._started) return;
        this._started = true;

        this.ws = new WebSocket(this.wsUrl);
        this.ws.binaryType = "arraybuffer";

        const waitForAck = new Promise((resolve) => {
            const handleMessage = (msg: MessageEvent) => {
                try {
                    const data = JSON.parse(msg.data);
                    if (data.type === "start_ack") {
                        this.ws?.removeEventListener("message", handleMessage);
                        resolve(true);
                    }
                } catch (e) { }
            };
            this.ws?.addEventListener("message", handleMessage);
        });

        await new Promise((res, rej) => {
            if (!this.ws) return rej();
            this.ws.onopen = res;
            this.ws.onerror = rej;
        });

        // 1. 전체 세션 시작 신호 한 번만 전송
        this.ws.send(JSON.stringify({ type: "start", order, question }));
        await waitForAck;

        console.log("[STT] 세션 시작됨. 3초 단위 루프 가동.");

        this.audioCtx = new AudioContext();
        if (this.audioCtx.state === "suspended") {
            await this.audioCtx.resume();
        }
        this.dest = this.audioCtx.createMediaStreamDestination();

        // 2. 내부 녹음 루프 시작
        this.recordingLoop();
    }

    private recordingLoop() {
        // 세션 자체가 종료되었으면 루프를 돌지 않음
        if (!this._started || !this.dest || !this.ws) return;

        const recorder = new MediaRecorder(this.dest.stream, { 
            mimeType: "audio/webm;codecs=opus" 
        });

        recorder.ondataavailable = async (evt) => {
            if (evt.data.size > 0 && this.ws?.readyState === WebSocket.OPEN) {
                const buffer = await evt.data.arrayBuffer();
                // 서버로 3초치 독립 WebM 파일 전송
                this.ws.send(buffer);
            }
        };

        recorder.onstop = () => {
            // 현재 리코더가 멈췄을 때, 전체 세션이 아직 진행 중이라면 즉시 다음 녹음 시작
            if (this._started) {
                this.recordingLoop();
            }
        };

        recorder.start();
        this.mediaRecorder = recorder;

        // 3초 뒤에 중지시켜서 ondataavailable을 트리거하고 onstop으로 다음 루프 실행
        this.loopTimer = setTimeout(() => {
            if (recorder.state === "recording") {
                recorder.stop();
            }
        }, this.chunkInterval);
    }

    // 참가자 트랙 추가/제거 로직 (기존과 동일)
    addTrack(id: string, stream: MediaStream) {
        if (!this.audioCtx || !this.dest || this.sources.has(id)) return;
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length === 0) return;
        const audioOnlyStream = new MediaStream([audioTracks[0]]);
        const sourceNode = this.audioCtx.createMediaStreamSource(audioOnlyStream);
        const gainNode = this.audioCtx.createGain();
        gainNode.gain.value = 1.0;
        sourceNode.connect(gainNode).connect(this.dest);
        this.sources.set(id, { sourceNode, gainNode });
    }

    removeTrack(id: string) {
        const source = this.sources.get(id);
        if (source) {
            source.gainNode.disconnect();
            source.sourceNode.disconnect();
            this.sources.delete(id);
        }
    }

    async stop(order: number) {
        console.log("[STT] 전체 세션 종료 요청됨.");
        this._started = false; // 루프 방지 플래그 먼저 해제

        // 1. 진행 중인 타이머 해제
        if (this.loopTimer) {
            clearTimeout(this.loopTimer);
            this.loopTimer = null;
        }

        // 2. 서버에 stop 신호 한 번만 전송
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            await new Promise(resolve => setTimeout(resolve, 500)); // 0.5초 딜레이
            this.ws.send(JSON.stringify({ type: "stop", order }));
        }

        // 3. 현재 녹음기 중지
        if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
            // onstop 이벤트에서 _started가 false이므로 재귀 호출되지 않음
            this.mediaRecorder.stop();
        }

        // 4. 리소스 정리
        this.sources.forEach((_, id) => this.removeTrack(id));
        if (this.audioCtx) {
            await this.audioCtx.close();
            this.audioCtx = null;
        }
        
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.mediaRecorder = null;
    }
}


