import { apiGet } from '@/lib/api';
import { config } from '@/config';

// ===========================================================================
// Mock 데이터
// ============================================

const MOCK_JOBS: Job[] = [
    // [개발] 백엔드 개발
    { id: 101, highLevel: "개발", midLevel: "백엔드 개발", lowLevel: "Java/Kotlin", name: "Spring Boot" },
    { id: 102, highLevel: "개발", midLevel: "백엔드 개발", lowLevel: "Java/Kotlin", name: "JPA/Hibernate" },
    { id: 103, highLevel: "개발", midLevel: "백엔드 개발", lowLevel: "Python", name: "Django" },
    { id: 104, highLevel: "개발", midLevel: "백엔드 개발", lowLevel: "Python", name: "FastAPI" },
    { id: 105, highLevel: "개발", midLevel: "백엔드 개발", lowLevel: "Node.js", name: "NestJS" },
    { id: 106, highLevel: "개발", midLevel: "백엔드 개발", lowLevel: "Go", name: "Gin/Echo" },

    // [개발] 프론트엔드 개발
    { id: 201, highLevel: "개발", midLevel: "프론트엔드 개발", lowLevel: "React", name: "Next.js" },
    { id: 202, highLevel: "개발", midLevel: "프론트엔드 개발", lowLevel: "React", name: "React Query" },
    { id: 203, highLevel: "개발", midLevel: "프론트엔드 개발", lowLevel: "Vue", name: "Nuxt.js" },
    { id: 204, highLevel: "개발", midLevel: "프론트엔드 개발", lowLevel: "Angular", name: "RxJS" },

    // [개발] 모바일 개발
    { id: 301, highLevel: "개발", midLevel: "모바일 개발", lowLevel: "iOS", name: "SwiftUI" },
    { id: 302, highLevel: "개발", midLevel: "모바일 개발", lowLevel: "Android", name: "Kotlin" },
    { id: 303, highLevel: "개발", midLevel: "모바일 개발", lowLevel: "크로스 플랫폼", name: "Flutter" },
    { id: 304, highLevel: "개발", midLevel: "모바일 개발", lowLevel: "크로스 플랫폼", name: "React Native" },

    // [인프라/DevOps]
    { id: 401, highLevel: "인프라/DevOps", midLevel: "DevOps", lowLevel: "CI/CD", name: "Jenkins/GitLab CI" },
    { id: 402, highLevel: "인프라/DevOps", midLevel: "DevOps", lowLevel: "컨테이너", name: "Docker/K8s" },
    { id: 403, highLevel: "인프라/DevOps", midLevel: "클라우드", lowLevel: "AWS", name: "EC2/S3" },

    // [데이터]
    { id: 501, highLevel: "데이터", midLevel: "AI/ML", lowLevel: "머신러닝", name: "Scikit-learn" },
    { id: 502, highLevel: "데이터", midLevel: "AI/ML", lowLevel: "딥러닝", name: "PyTorch/TensorFlow" },
    { id: 503, highLevel: "데이터", midLevel: "데이터 엔지니어링", lowLevel: "데이터베이스", name: "MySQL/PostgreSQL" },

    // [기타]
    { id: 601, highLevel: "기타", midLevel: "QA/테스트", lowLevel: "자동화 테스트", name: "Selenium/Cypress" },
    { id: 602, highLevel: "기타", midLevel: "블록체인", lowLevel: "스마트 컨트랙트", name: "Solidity" }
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
