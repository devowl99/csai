import { apiPost } from '@/lib/api';

export const aiService = {
    /**
     * AI 주제 생성 요청
     * POST /api/groups/{groupId}/topics
     */
    async generateTopics(groupId: number): Promise<void> {
        // 202 Accepted returns no body, so we use void
        return apiPost<void>(`/api/groups/${groupId}/topics`);
    },
};
