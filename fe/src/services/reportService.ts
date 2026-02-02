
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
     * 보고서 상세 조회
     * @param reportId - 보고서 ID
     */
    async getReportDetail(reportId: string): Promise<{
        sessionInfo: {
            title: string;
            date: string;
            duration: string;
            participantCount: number;
        },
        studySummary: string;
    }> {
        if (config.features.useMockData) {
            await new Promise((resolve) => setTimeout(resolve, 300));
            return {
                sessionInfo: {
                    title: "네이버 백엔드 면접 스터디 (Mock)",
                    date: "2026-01-21",
                    duration: "45분",
                    participantCount: 3
                },
                studySummary: `[Mock] 오늘 스터디에서는 Spring Boot와 데이터베이스 설계에 대해 다뤘습니다.\n\nIoC/DI 개념과 정규화/역정규화 트레이드오프에 대해 토론했습니다.`
            };
        }

        // 실제 API 미구현 시, getUserReports() 등을 활용하거나 
        // /api/reports/{id} 가 있다면 호출
        return {
            sessionInfo: {
                title: "서버 API 연동 필요",
                date: "-",
                duration: "-",
                participantCount: 0
            },
            studySummary: "아직 백엔드에 상세 조회 API가 없습니다."
        };
    },
};
