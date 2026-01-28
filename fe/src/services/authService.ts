import { apiPost, apiGet } from '@/lib/api';
import {
    LoginRequest,
    LoginResponse,
    SignupRequest,
    SignupResponse,
    User,
} from '@/types/api';

// ============================================
// 인증 API 서비스
// ============================================

export const authService = {
    /**
     * 회원가입
     */
    async signup(data: SignupRequest): Promise<SignupResponse> {
        return apiPost<SignupResponse>('/api/auth/signup', data);
    },

    /**
     * 로그인
     * 성공 시 JSESSIONID 쿠키가 자동으로 설정됨
     */
    async login(data: LoginRequest): Promise<LoginResponse> {
        return apiPost<LoginResponse>('/api/auth/login', data);
    },

    /**
     * 로그아웃
     * JSESSIONID 쿠키가 자동으로 삭제됨
     */
    async logout(): Promise<void> {
        await apiPost<void>('/api/auth/logout');
    },

    /**
     * 현재 로그인한 사용자 정보 조회
     */
    async getCurrentUser(): Promise<User> {
        return apiGet<User>('/api/auth/me');
    },
};
