import { apiPatch } from '@/lib/api';

/**
 * 사용자 관련 API 서비스
 */
export const userService = {
    /**
     * 사용자 프로필(닉네임) 수정
     * 
     * @param data - 수정할 데이터
     * @param data.nickname - 새로운 닉네임
     * @returns Promise<void> (204 No Content)
     * 
     * @example
     * ```typescript
     * await userService.updateProfile({ nickname: "새닉네임" });
     * ```
     */
    async updateProfile(data: {
        nickname?: string;
    }): Promise<void> {
        return apiPatch<void>('/api/users/me', data);
    },
};
