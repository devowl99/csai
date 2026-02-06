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

    constructor(wsBaseUrl: string, groupId: string, sessionId: string) {
        // http -> ws 변환 로직 포함

        if (!wsBaseUrl) {
            console.error("❌ AI 서버 URL이 설정되지 않았습니다. config/index.ts를 확인하세요.");
            // 임시 테스트용 ngrok 주소를 여기에 직접 넣을 수도 있습니다.
            wsBaseUrl = "https://1ef6-211-192-252-16.ngrok-free.app"; 
        }

        const protocol = 'wss';
        const cleanBase = wsBaseUrl.replace(/^https?:\/\//, '');
        this.wsUrl = `${protocol}://${cleanBase}/ws/stt?groupId=${groupId}&sessionId=${sessionId}`;
        console.log("🔗 시도 중인 웹소켓 URL:", this.wsUrl);
    }

    async start({ order, question }: { order: number; question: string }) {
        if (this._started) return;
        this._started = true;

        this.ws = new WebSocket(this.wsUrl);
        this.ws.binaryType = "arraybuffer";

        // 1. 서버의 응답(start_ack)을 기다리는 Promise 생성
        const waitForAck = new Promise((resolve) => {
            const handleMessage = (msg: MessageEvent) => {
                try {
                    const data = JSON.parse(msg.data);
                    if (data.type === "start_ack") {
                        this.ws?.removeEventListener("message", handleMessage);
                        resolve(true);
                    }
                } catch (e) { /* JSON이 아닌 바이너리는 무시 */ }
            };
            this.ws?.addEventListener("message", handleMessage);
        });

        await new Promise((res, rej) => {
            if (!this.ws) return rej();
            this.ws.onopen = res;
            this.ws.onerror = rej;
        });

        // 2. 서버에 'start' 메시지 전송
        this.ws.send(JSON.stringify({ type: "start", order, question }));

        // 3. 서버가 준비될 때까지 대기
        await waitForAck;
        console.log("[STT] 서버 준비 완료, 녹음 전송을 시작합니다.");

        // 4. 그 이후에 MediaRecorder 시작
        this.audioCtx = new AudioContext();
        this.dest = this.audioCtx.createMediaStreamDestination();
        this.mediaRecorder = new MediaRecorder(this.dest.stream, { mimeType: "audio/webm;codecs=opus" });
        
        this.mediaRecorder.ondataavailable = async (evt) => {
            if (evt.data.size > 0 && this.ws?.readyState === WebSocket.OPEN) {
                const buf = await evt.data.arrayBuffer();
                this.ws.send(buf); // 이제 서버의 accept_audio가 True이므로 안전하게 수신됩니다.
            }
        };
        this.mediaRecorder.start(500);
    }

    /**
     * LiveKit에서 수신한 원격 참여자의 트랙을 믹서에 추가
     */
    addTrack(id: string, stream: MediaStream) {
        // 1. 기초 상태 확인
        if (!this.audioCtx || !this.dest || this.sources.has(id)) return;

        // 2. 오디오 트랙 추출 및 유효성 검사
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length === 0) {
            console.warn(`[Mixer] ${id}의 스트림에 오디오 트랙이 없습니다.`, stream.getTracks().map(t => `${t.kind}:${t.readyState}`));
            return;
        }

        // 3. 오디오 트랙만 포함된 새로운 MediaStream 생성
        // 비디오 트랙 등이 섞여 있을 경우 발생할 수 있는 WebAudio API의 혼선을 방지합니다.
        const audioOnlyStream = new MediaStream([audioTracks[0]]);

        try {
            // 4. 소스 노드 생성 및 연결
            const sourceNode = this.audioCtx.createMediaStreamSource(audioOnlyStream);
            const gainNode = this.audioCtx.createGain();
            gainNode.gain.value = 1.0;

            // 소스 -> 게인 -> 목적지(dest) 순으로 연결
            sourceNode.connect(gainNode).connect(this.dest);

            // 5. 관리 맵에 저장 (추후 removeTrack 시 사용)
            this.sources.set(id, { sourceNode, gainNode });
            
            console.log(`[Mixer] 트랙 추가 성공: ${id}, 활성 트랙 수: ${audioTracks.length}`);
        } catch (error) {
            console.error(`[Mixer] ${id}의 소스 노드 생성 중 오류 발생:`, error);
        }
    }

    removeTrack(id: string) {
        const source = this.sources.get(id);
        if (source) {
            source.gainNode.disconnect();
            source.sourceNode.disconnect();
            this.sources.delete(id);
        }
    }

    async stop() {
        this._started = false;
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            try {
                this.ws.send(JSON.stringify({ type: "stop" }));
            } catch (e) {
                console.warn("Stop 시그널 전송 실패:", e);
            }
        }
        this.mediaRecorder?.stop();
        this.sources.forEach((_, id) => this.removeTrack(id));
        await this.audioCtx?.close();
        this.ws?.close();
        this.ws = null;
        this.audioCtx = null;
    }
}


