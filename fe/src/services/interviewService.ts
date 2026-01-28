import { apiPost, apiGet } from '@/lib/api';

export interface Question {
    id: number;
    content: string;
    category: "common" | "tech" | "project";
}

export interface CreateSessionRequest {
    groupId: string;
    questionIds: number[];
}

export interface CreateSessionResponse {
    sessionId: string;
}

const MOCK_QUESTIONS: Question[] = [
    // 공통/인성
    { id: 1, content: "간단한 자기소개를 해주세요.", category: "common" },
    { id: 2, content: "자신의 장단점은 무엇인가요?", category: "common" },
    { id: 3, content: "이 직무에 지원하게 된 동기는 무엇인가요?", category: "common" },
    { id: 4, content: "가장 힘들었던 경험과 그것을 극복한 방법을 이야기해주세요.", category: "common" },

    // 기술 (CS/FE/BE 혼합)
    { id: 11, content: "RESTful API란 무엇인가요?", category: "tech" },
    { id: 12, content: "프로세스와 스레드의 차이를 설명해주세요.", category: "tech" },
    { id: 13, content: "CORS란 무엇이며 어떻게 해결하나요?", category: "tech" },
    { id: 14, content: "브라우저 렌더링 과정을 설명해주세요.", category: "tech" },
    { id: 15, content: "TCP와 UDP의 차이는 무엇인가요?", category: "tech" },

    // 프로젝트
    { id: 21, content: "프로젝트에서 맡은 역할은 무엇이었나요?", category: "project" },
    { id: 22, content: "프로젝트 진행 중 발생한 갈등을 어떻게 해결했나요?", category: "project" },
    { id: 23, content: "가장 기술적으로 도전적이었던 부분은 무엇인가요?", category: "project" },
];

export const interviewService = {
    /**
     * 면접 질문 목록 조회 (Mock)
     */
    async getQuestions(): Promise<Question[]> {
        return new Promise((resolve) => {
            setTimeout(() => resolve(MOCK_QUESTIONS), 300);
        });
    },

    /**
     * 면접 세션 생성 (Mock)
     */
    async createSession(data: CreateSessionRequest): Promise<CreateSessionResponse> {
        return new Promise((resolve) => {
            setTimeout(() => {
                // Mock Session ID 생성
                const sessionId = `session-${Date.now()}`;
                resolve({ sessionId });
            }, 500);
        });
    }
};
