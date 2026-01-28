// Job-related types and services
export interface Job {
    id: number;
    name: string;
    category: string;
}

// Mock job data - will be replaced with actual API call later
const MOCK_JOBS: Job[] = [
    // 백엔드 개발
    { id: 1, name: "Java/Spring", category: "백엔드 개발" },
    { id: 2, name: "Node.js/Express", category: "백엔드 개발" },
    { id: 3, name: "Python/Django", category: "백엔드 개발" },
    { id: 4, name: "Python/FastAPI", category: "백엔드 개발" },

    // 프론트엔드 개발
    { id: 5, name: "React", category: "프론트엔드 개발" },
    { id: 6, name: "Vue.js", category: "프론트엔드 개발" },
    { id: 7, name: "Angular", category: "프론트엔드 개발" },

    // 모바일 개발
    { id: 8, name: "iOS/Swift", category: "모바일 개발" },
    { id: 9, name: "Android/Kotlin", category: "모바일 개발" },
    { id: 10, name: "React Native", category: "모바일 개발" },
    { id: 11, name: "Flutter", category: "모바일 개발" },

    // 기타
    { id: 12, name: "DevOps/인프라", category: "DevOps" },
    { id: 13, name: "데이터 엔지니어링", category: "데이터" },
    { id: 14, name: "머신러닝/AI", category: "데이터" },
];

export const jobService = {
    // TODO: 추후 백엔드 API 연동 필요
    // GET /api/jobs
    getJobs: async (): Promise<Job[]> => {
        // Simulate API delay
        await new Promise((resolve) => setTimeout(resolve, 100));
        return MOCK_JOBS;
    },
};
