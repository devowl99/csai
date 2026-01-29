import { apiGet } from '@/lib/api';
import { config } from '@/config';

// ===========================================================================
// Mock 데이터
// ============================================

const MOCK_JOBS = [
    {
        id: 1,
        name: "삼성전자 - 소프트웨어 엔지니어",
        category: "백엔드 개발",
    },
    {
        id: 2,
        name: "네이버 - 백엔드 개발자",
        category: "백엔드 개발",
    },
    {
        id: 3,
        name: "카카오 - 프론트엔드 개발자",
        category: "프론트엔드 개발",
    },
];

// Job-related types
export interface Job {
    id: number;
    name: string;
    category: string;
}

// ============================================
// 채용 공고 API 서비스
// ============================================

export const jobService = {
    /**
     * 채용 공고 목록 조회
     * Mock 모드: 사전 정의된 공고 목록 반환
     * @returns 채용 공고 목록
     * @throws {ApiError} 조회 실패 시
     */
    async getJobs(): Promise<Job[]> {
        // 백엔드 구현 전까지 강제로 Mock 데이터 사용
        const useMock = true;
        if (useMock || config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 100));
            return MOCK_JOBS;
        }

        return apiGet('/api/jobs');
    },
};
