
import { config } from '@/config';
import { Report } from '@/app/components/ReportCard';

// ============================================
// Backend 응답 타입 정의
// ============================================

/**
 * Backend ReportDetailResponse 타입
 * - Backend API가 실제로 반환하는 구조
 */
interface BackendReportDetailResponse {
    reportId: number;
    groupName: string;
    status: 'CREATING' | 'COMPLETED' | 'FAILED';
    createdAt: string;
    chunks: BackendReportChunkResponse[];
}

/**
 * Backend ReportChunkResponse 타입
 */
interface BackendReportChunkResponse {
    order: number;              // 질문 번호
    questionToPic: string;      // ⚠️ Backend 오타 (questionTopic이어야 하지만 그대로 사용)
    answer: string;
    summary: string;
    feedback: string;
    sentiment: number[];        // List<Double> → number[]
    intention: string;          // ⚠️ Frontend는 intent
    pause: string;              // 정적 구간 발생 횟수 및 피드백
    silence: string;            // 전체 발화 중 침묵 비율 및 피드백
}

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
            const { groupService } = await import('./groupService');
            const groups = await groupService.getUserGroups();

            // 2. Fetch reports for each group (parallel)
            const reportPromises = groups.map(group =>
                groupService.getGroupReports(group.id, 0, 5)
                    .then(res => res.reports.map(r => ({
                        ...r,
                        groupName: group.title
                    })))
                    .catch(() => [])
            );

            const allReports = await Promise.all(reportPromises);

            // 3. Flatten and sort by date (desc) - 원본 날짜로 정렬
            return allReports.flat().sort((a, b) =>
                new Date(b.sessionDateRaw).getTime() - new Date(a.sessionDateRaw).getTime()
            ) as unknown as Report[];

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

            // Mock 데이터 (Backend 형식에 맞춤)
            const mockReport: import('@/types/api').ReportDetail = {
                reportId: typeof reportId === 'string' ? parseInt(reportId) : reportId,
                groupName: '면접 스터디 그룹',
                status: 'COMPLETED',
                createdAt: '2026-02-05T06:00:00',
                chunks: [
                    {
                        chunkId: 1,
                        order: 1,
                        questionTopic: '살면서 다양한 커뮤니케이션을 경험해 보셨을 텐데요 혹시 그중에서 제일 어려웠던 경험을 한 가지만 꼽자면 그것은 무엇이었나요',
                        answer: '커뮤니케이션이라고 하면 대인간의 소통과 대화가 가장 중요한 것 같아요. 소통, 커뮤니케이션하기 어려운 분들이 일방적인 사람들이었던 것 같습니다. 자기 이야기를 하고 남의 이야기를 잘 듣지 않고 자기 방식대로 고집을 하면서 그것을 강요하는 그런 커뮤니케이션을 가지고 있었던 동료나 상사 같은 분들이 참 어려웠던 것 같아요.',
                        summary: '대인간의 소통과 대화가 가장 중요한 것 같습니다. 자기 이야기를 하고 남의 이야기를 잘 듣지 않고 자기 방식대로 고집을 하면서 강요하는 커뮤니케이션을 가지고 있었던 사람들이 참 어려웠습니다.',
                        feedback: '강점: 핵심 문제인 \'일방적 소통\' 을 바로 짚으시고, 감정이입되는 표현으로 면접관의 공감을 얻기 좋은 어조로 말씀하셨어요. 표현이 자연스럽고 어떤 유형의 커뮤니케이션이 어려웠는지 명확히 드러난 점이 좋습니다요.\n\n보완할 점: 답변이 반복되는 느낌이 있고, 구체적인 사례와 본인이 취한 행동, 그 결과가 빠져 있어 설득력이 떨어져요. \'누가(동료/상사), 언제(프로젝트나 상황), 무슨 일이 있었는지, 내가 무엇을 했고 어떤 결과가 났는지\'를 더 명확히 제시할 필요가 있어요.\n\n구체적인 개선 방법: 먼저 STAR(상황-Situation, 과제-Task, 행동-Action, 결과-Result) 구조로 1~2분 분량으로 정리해 말해보세요. 예시 문장으로는 "한 프로젝트에서 X라는 상황이 있었고, 상대가 일방적으로 결정하려 했습니다. 저는 먼저 상대 입장을 경청하고 요약해 확인한 뒤 대안을 제시했고, 그 결과 합의된 방향으로 진행되어 일정 지연을 막을 수 있었습니다"처럼 상황·행동·결과를 순서대로 말해보세요. 또한 갈등 해결의 구체적 방법(적극적 경청, 요약·확인 질문, 대안 제시, 기대치 합의 등)을 한두 가지 섞어 설명하면 좋습니다요. 연습 팁으로는 사례를 30초 요약본과 1분 상세본으로 준비해 녹음하면서 다듬어 보세요.\n\n확인 질문(가정 제시): 이 경험은 주로 동료와의 일이었나요, 아니면 상사와의 갈등을 더 말하신 건가요? 혹시 떠오르는 한 가지 구체적 사례(언제, 어떤 프로젝트였는지)를 말씀해 주실 수 있나요? 그때 본인이 실제로 시도한 행동이 있다면 무엇이었는지도 알려주시면 좋겠습니다요.',
                        intent: '소통이 원활해요',
                        emotionScores: [0.0005905690704821609, -0.9985780866700225, -0.0013657633680850267, -0.9991908112424426]
                    }
                ]
            };

            return mockReport;
        }

        // 실제 API 호출
        const { apiGet } = await import('@/lib/api');
        const beResponse = await apiGet<BackendReportDetailResponse>(`/api/reports/${reportId}`);

        // Backend → Frontend 변환 (어댑터)
        return {
            reportId: beResponse.reportId,
            groupName: beResponse.groupName,
            status: beResponse.status,
            createdAt: beResponse.createdAt,
            chunks: beResponse.chunks.map((chunk) => ({
                chunkId: chunk.order,          // order를 chunkId로 사용
                order: chunk.order,
                questionTopic: chunk.questionToPic, // ⚠️ Backend 오타 그대로 사용
                answer: chunk.answer,
                summary: chunk.summary,
                feedback: chunk.feedback,
                intent: chunk.intention,       // intention → intent 변환
                emotionScores: chunk.sentiment, // sentiment → emotionScores (number[] 그대로)
                pause: chunk.pause,            // 정적 구간 발생 횟수 및 피드백
                silence: chunk.silence,        // 전체 발화 중 침묵 비율 및 피드백
            })),
        };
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
