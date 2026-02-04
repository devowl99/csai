
import { config } from '@/config';
import { Report } from '@/app/components/ReportCard'; // Assuming Report type is exported from here or types file

// ============================================
// Mock 데이터
// ============================================

const MOCK_REPORTS: Report[] = [
    {
        id: "1",
        sessionDate: "2026-01-21",
        groupName: "네이버 백엔드 면접 스터디",
        duration: "45분",
    },
    {
        id: "2",
        sessionDate: "2026-01-20",
        groupName: "카카오 풀스택 준비반",
        duration: "50분",
    },
    {
        id: "3",
        sessionDate: "2026-01-18",
        groupName: "삼성전자 SW 직군 대비",
        duration: "40분",
    },
];

// ============================================
// Report API 서비스
// ============================================

export const reportService = {
    /**
     * 내 분석 보고서 목록 조회
     */
    async getUserReports(): Promise<Report[]> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 300));
            return [...MOCK_REPORTS];
        }

        try {
            // 1. Get User Groups
            const { groupService } = await import('./groupService'); // Avoid circular dependency
            const groups = await groupService.getUserGroups();

            // 2. Fetch reports for each group (parallel)
            const reportPromises = groups.map(group =>
                groupService.getGroupReports(group.id, 0, 5)
                    .then(res => res.reports.map(r => ({
                        ...r,
                        groupName: group.title // Add group name context
                    })))
                    .catch(() => []) // Ignore errors for individual groups
            );

            const allReports = await Promise.all(reportPromises);

            // 3. Flatten and sort by date (desc)
            return allReports.flat().sort((a, b) =>
                new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime()
            ) as unknown as Report[]; // Type assertion needed due to slight mismatch in aggregated Report structure

        } catch (error) {
            console.error("Failed to aggregate user reports:", error);
            return [];
        }
    },

    /**
     * 보고서 상세 조회 (청크 기반)
     * @param reportId - 보고서 ID
     */
    async getReportDetail(reportId: string | number): Promise<import('@/types/api').ReportDetail> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 800));

            // Mock 데이터
            const mockReport: import('@/types/api').ReportDetail = {
                reportId: typeof reportId === 'string' ? parseInt(reportId) : reportId,
                sessionId: 1,
                groupId: 1,
                status: 'COMPLETED',
                createdAt: '2026-02-03T14:30:00',
                chunks: [
                    {
                        chunkId: 1,
                        order: 1,
                        questionTopic: '자기소개',
                        answer: '안녕하세요. 저는 3년차 백엔드 개발자입니다. 주로 Spring Boot와 JPA를 사용하여 RESTful API를 개발해왔습니다.',
                        feedback: '좋은 시작입니다. 다만 구체적인 프로젝트 경험이나 성과를 추가하면 더욱 인상적일 것입니다.'
                    },
                    {
                        chunkId: 2,
                        order: 2,
                        questionTopic: '최근 진행한 프로젝트',
                        answer: '전자상거래 플랫폼의 결제 시스템을 개발했습니다. MSA 아키텍처를 적용하여 주문, 결제, 배송 서비스를 분리했고, Kafka를 통해 비동기 메시징을 구현했습니다.',
                        feedback: '프로젝트 설명이 구체적이고 좋습니다. 성과 지표(처리량 개선, 응답 시간 단축 등)를 추가하면 더욱 좋을 것 같습니다.'
                    },
                    {
                        chunkId: 3,
                        order: 3,
                        questionTopic: '기술적 어려움 극복 경험',
                        answer: '대용량 트래픽 처리 시 DB 병목 현상이 발생했습니다. Redis 캐시를 도입하고 쿼리 최적화를 통해 응답 시간을 70% 개선했습니다.',
                        feedback: '훌륭한 문제 해결 사례입니다. 기술적 의사결정 과정과 트레이드오프에 대한 고민을 언급하면 더욱 깊이 있는 답변이 될 것입니다.'
                    }
                ]
            };

            return mockReport;
        }

        // 실제 API 호출
        const { apiGet } = await import('@/lib/api');
        return apiGet<import('@/types/api').ReportDetail>(`/api/reports/${reportId}`);
    },

    /**
     * 보고서 스크랩
     */
    async scrapReport(reportId: string | number): Promise<void> {
        const { apiPost } = await import('@/lib/api');
        await apiPost(`/api/reports/${reportId}/scrap`);
    },

    /**
     * 스크랩 취소
     */
    async unscrapReport(reportId: string | number): Promise<void> {
        const { apiDelete } = await import('@/lib/api');
        await apiDelete(`/api/reports/${reportId}/scrap`);
    },

    /**
     * 스크랩 여부 확인
     */
    async checkScrapStatus(reportId: string | number): Promise<boolean> {
        const { apiGet } = await import('@/lib/api');
        const response = await apiGet<import('@/types/api').SavedReportStatusResponse>(
            `/api/reports/${reportId}/scrap`
        );
        return response.scrapped;
    },
};
