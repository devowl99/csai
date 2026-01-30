import { apiGet, apiPost } from '@/lib/api';
import { config } from '@/config';

// ============================================
// 타입 정의
// ============================================

export interface Memo {
    memoId: number;
    authorId: number;
    authorNickname: string;
    content: string;
    createdAt: string;
    editable: boolean; // 현재 사용자가 수정 가능한지 여부
}

export interface CreateMemoRequest {
    content: string;
}

export interface UpdateMemoRequest {
    content: string;
}

export interface MemoListResponse {
    memos: Memo[];
    totalCount: number;
    hasNext: boolean;
}

// ============================================
// Mock 데이터
// ============================================

const MOCK_MEMOS: Memo[] = [
    {
        memoId: 1,
        authorId: 1,
        authorNickname: '테스트유저',
        content: '첫 번째 메모입니다.',
        createdAt: new Date().toISOString(),
        editable: true,
    },
    {
        memoId: 2,
        authorId: 2,
        authorNickname: '다른유저',
        content: '두 번째 메모입니다.',
        createdAt: new Date().toISOString(),
        editable: false,
    },
];

// ============================================
// 메모 API 서비스
// ============================================

export const memoService = {
    /**
     * 메모 생성
     * @param groupId - 그룹 ID
     * @param data - 메모 내용
     * @returns 생성된 메모 ID
     * @throws {ApiError} 권한 없음 또는 그룹 없음
     */
    async createMemo(groupId: string, data: CreateMemoRequest): Promise<number> {
        if (config.features.useMockData) {
            return new Promise((resolve) => {
                setTimeout(() => {
                    const newMemo: Memo = {
                        memoId: MOCK_MEMOS.length + 1,
                        authorId: 1,
                        authorNickname: '테스트유저',
                        content: data.content,
                        createdAt: new Date().toISOString(),
                        editable: true,
                    };
                    MOCK_MEMOS.push(newMemo);
                    resolve(newMemo.memoId);
                }, 500);
            });
        }

        const memoId = await apiPost<number>(`/api/groups/${groupId}/memos`, data);
        return memoId;
    },

    /**
     * 메모 목록 조회 (페이징)
     * @param groupId - 그룹 ID
     * @param page - 페이지 번호 (0부터 시작)
     * @param size - 페이지 크기 (기본 10)
     * @returns 메모 목록 및 페이징 정보
     * @throws {ApiError} 권한 없음
     */
    async getMemos(groupId: string, page: number = 0, size: number = 10): Promise<MemoListResponse> {
        if (config.features.useMockData) {
            return new Promise((resolve) => {
                setTimeout(() => {
                    const start = page * size;
                    const end = start + size;
                    const paginatedMemos = MOCK_MEMOS.slice(start, end);
                    resolve({
                        memos: paginatedMemos,
                        totalCount: MOCK_MEMOS.length,
                        hasNext: end < MOCK_MEMOS.length,
                    });
                }, 500);
            });
        }

        const response = await apiGet<MemoListResponse>(
            `/api/groups/${groupId}/memos?page=${page}&size=${size}`
        );
        return response;
    },

    /**
     * 메모 상세 조회
     * @param groupId - 그룹 ID
     * @param memoId - 메모 ID
     * @returns 메모 상세 정보
     * @throws {ApiError} 권한 없음 또는 메모 없음
     */
    async getMemo(groupId: string, memoId: number): Promise<Memo> {
        if (config.features.useMockData) {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    const memo = MOCK_MEMOS.find((m) => m.memoId === memoId);
                    if (!memo) {
                        reject(new Error('Memo not found'));
                        return;
                    }
                    resolve(memo);
                }, 300);
            });
        }

        const memo = await apiGet<Memo>(`/api/groups/${groupId}/memos/${memoId}`);
        return memo;
    },

    /**
     * 메모 수정
     * @param groupId - 그룹 ID
     * @param memoId - 메모 ID
     * @param data - 수정할 메모 내용
     * @returns 수정된 메모 ID
     * @throws {ApiError} 권한 없음 (작성자가 아님)
     */
    async updateMemo(groupId: string, memoId: number, data: UpdateMemoRequest): Promise<number> {
        if (config.features.useMockData) {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    const memo = MOCK_MEMOS.find((m) => m.memoId === memoId);
                    if (!memo) {
                        reject(new Error('Memo not found'));
                        return;
                    }
                    if (!memo.editable) {
                        reject(new Error('Permission denied'));
                        return;
                    }
                    memo.content = data.content;
                    resolve(memo.memoId);
                }, 500);
            });
        }

        const updatedMemoId = await apiPost<number>(
            `/api/groups/${groupId}/memos/${memoId}`,
            data,
            { method: 'PUT' }
        );
        return updatedMemoId;
    },

    /**
     * 메모 삭제
     * @param groupId - 그룹 ID
     * @param memoId - 메모 ID
     * @returns void
     * @throws {ApiError} 권한 없음 (작성자가 아님)
     */
    async deleteMemo(groupId: string, memoId: number): Promise<void> {
        if (config.features.useMockData) {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    const memoIndex = MOCK_MEMOS.findIndex((m) => m.memoId === memoId);
                    if (memoIndex === -1) {
                        reject(new Error('Memo not found'));
                        return;
                    }
                    if (!MOCK_MEMOS[memoIndex].editable) {
                        reject(new Error('Permission denied'));
                        return;
                    }
                    MOCK_MEMOS.splice(memoIndex, 1);
                    resolve();
                }, 500);
            });
        }

        await apiPost<void>(`/api/groups/${groupId}/memos/${memoId}`, undefined, { method: 'DELETE' });
    },
};
