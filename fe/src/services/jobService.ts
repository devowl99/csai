import { apiGet } from '@/lib/api';
import { config } from '@/config';

// ===========================================================================
// Mock 데이터
// ============================================

const MOCK_JOBS = [
    {
        id: 1,
        name: "정보기술전략",
        highLevel: "정보통신",
        midLevel: "정보기술",
        lowLevel: "정보기술전략·계획",
    },
    {
        id: 2,
        name: "SW아키텍처",
        highLevel: "정보통신",
        midLevel: "정보기술",
        lowLevel: "정보기술개발",
    },
];

// Job-related types
// Job-related types
export interface Job {
    id: number;
    name: string; // 세분류 (Detail)
    highLevel: string; // 대분류
    midLevel: string; // 중분류
    lowLevel: string; // 소분류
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
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 100));
            return MOCK_JOBS;
        }

        const response = await apiGet<Job[]>('/api/jobs');
        return Array.isArray(response) ? response : [];
    },
};
