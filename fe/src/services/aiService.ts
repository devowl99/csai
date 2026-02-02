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
        // 202 Accepted returns no body, so we use void
        return apiPost<void>(`/api/groups/${groupId}/topics`);
    },

    /**
     * AI 주제 1개 소비 (랜덤으로 미사용 주제 가져오기)
     * POST /api/groups/{groupId}/topics/consume
     */
    async consumeTopic(groupId: number): Promise<{
        topicId: number;
        content: string;
    }> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 500));
            return { topicId: 101, content: "Mock Topic: Explain DI in Spring" };
        }
        return apiPost<{ topicId: number; content: string; }>(`/api/groups/${groupId}/topics/consume`);
    },

    /**
     * AI 질문 생성 요청
     * POST /api/groups/{groupId}/questions
     */
    async generateQuestions(groupId: number): Promise<void> {
        // 202 Accepted returns no body, so we use void
        return apiPost<void>(`/api/groups/${groupId}/questions`);
    },

    /**
     * AI 질문 1개 소비 (랜덤으로 미사용 질문 가져오기)
     * POST /api/groups/{groupId}/questions/consume
     * @param groupId - 그룹 ID
     * @returns 질문 ID와 내용
     * @throws {ApiError} 사용 가능한 질문이 없음 (409 Conflict)
     */
    async consumeQuestion(groupId: number): Promise<{
        questionId: number;
        content: string;
    }> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 500));
            return { questionId: 202, content: "Mock Question: What is N+1 problem?" };
        }

        const response = await apiPost<{
            questionId: number;
            content: string;
        }>(`/api/groups/${groupId}/questions/consume`);

        return response;
    },

    /**
     * STT (Speech-to-Text) 음성 텍스트 변환
     * Mock 모드: 즉시 샘플 텍스트 반환
     * @param audioData - 음성 데이터 (Blob 또는 File)
     * @returns 변환된 텍스트
     * @throws {ApiError} STT 처리 실패 시
     */
    async stt(audioData: Blob): Promise<string> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            return '이것은 모의 음성 텍스트 변환 결과입니다.';
        }

        const formData = new FormData();
        formData.append('audio', audioData);
        // TODO: AI 서버 연동
        throw new Error('AI STT 서비스 연동 대기 중');
    },

    /**
     * 면접 피드백 분석
     * Mock 모드: 사전 정의된 피드백 반환
     * @param interviewId - 면접 세션 ID
     * @returns AI 분석 피드백 (점수, 강점, 개선점)
     * @throws {ApiError} 분석 실패 시
     */
    async getFeedback(interviewId: string): Promise<typeof MOCK_FEEDBACK> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 800));
            return MOCK_FEEDBACK;
        }

        return apiGet(`/api/ai/feedback/${interviewId}`);
    },
};
