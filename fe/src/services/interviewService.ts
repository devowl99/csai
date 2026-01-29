import { apiPost, apiGet } from '@/lib/api';
import { config } from '@/config';

// ============================================
// 타입 정의
// ============================================

export interface Question {
    id: string;
    topic: string;
    question: string;
    difficulty: string;
}

// ============================================
// Mock 데이터
// ============================================

const MOCK_QUESTIONS: Question[] = [
    { id: '1', topic: 'Network', question: 'OSI 7계층에 대해 설명하세요', difficulty: 'medium' },
    { id: '2', topic: 'Database', question: '정규화란 무엇인가요?', difficulty: 'easy' },
    { id: '3', topic: 'Algorithm', question: '퀵 정렬의 시간복잡도는?', difficulty: 'medium' },
];

const MOCK_SESSION = {
    id: 'mock-session-1',
    groupId: 'mock-group-1',
    status: 'active' as const,
    participants: [
        { id: '1', name: '사용자1', isReady: true },
        { id: '2', name: '사용자2', isReady: true },
    ],
    startedAt: new Date().toISOString(),
};

// ============================================
// 면접 API 서비스
// ============================================

export const interviewService = {
    /**
     * 면접 세션 시작
     * Mock 모드: 즉시 Mock 세션 반환
     * @param groupId - 그룹 ID
     * @returns 생성된 면접 세션 정보
     * @throws {ApiError} 세션 생성 실패 시
     */
    async startSession(groupId: string) {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 500));
            return { ...MOCK_SESSION, groupId };
        }

        return apiPost(`/api/interviews/sessions`, { groupId });
    },

    /**
     * 면접 세션 종료
     * Mock 모드: 즉시 성공 반환
     * @param sessionId - 세션 ID
     * @throws {ApiError} 세션 종료 실패 시
     */
    async endSession(sessionId: string) {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 300));
            return { success: true };
        }

        return apiPost(`/api/interviews/sessions/${sessionId}/end`);
    },

    /**
     * AI 면접 질문 목록 조회
     * Mock 모드: 사전 정의된 질문 목록 반환
     * @param topic - 주제 (선택)
     * @returns 면접 질문 목록
     * @throws {ApiError} 조회 실패 시
     */
    async getQuestions(topic?: string): Promise<Question[]> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 400));
            return topic
                ? MOCK_QUESTIONS.filter(q => q.topic === topic)
                : MOCK_QUESTIONS;
        }

        const url = topic
            ? `/api/interviews/questions?topic=${topic}`
            : `/api/interviews/questions`;
        return apiGet<Question[]>(url);
    },

    /**
     * 특정 면접 질문 추가
     * Mock 모드: 즉시 성공 반환
     * @param sessionId - 세션 ID
     * @param questionText - 질문 텍스트
     * @returns 추가된 질문 정보
     * @throws {ApiError} 추가 실패 시
     */
    async addQuestion(sessionId: string, questionText: string) {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 300));
            return {
                id: `mock-q-${Date.now()}`,
                question: questionText,
                addedAt: new Date().toISOString(),
            };
        }

        return apiPost(`/api/interviews/sessions/${sessionId}/questions`, {
            question: questionText,
        });
    },
};
