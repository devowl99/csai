import { apiPost, apiGet } from '@/lib/api';
import {
    LoginRequest,
    LoginResponse,
    SignupRequest,
    SignupResponse,
    User,
    BackendUser,
} from '@/types/api';
import { config } from '@/config';

// ============================================
// Mock 데이터
// ============================================

const MOCK_USER: User = {
    id: 1,
    email: 'test@example.com',
    nickname: '테스트유저',
};

// ============================================
// 인증 API 서비스
// ============================================

export const authService = {
    /**
     * 회원가입
     * @param data - 회원가입 정보 (이메일, 비밀번호, 닉네임, 전화번호)
     * @returns 생성된 사용자 정보
     * @throws {ApiError} 회원가입 실패 시
     */
    async signup(data: SignupRequest): Promise<SignupResponse> {
        if (config.features.useMockData) {
            // Mock: 간단한 검증 후 성공 응답
            await new Promise(resolve => setTimeout(resolve, 500));
            return {
                success: true,
                message: '회원가입 성공',
            };
        }

        return apiPost<SignupResponse>('/api/auth/signup', data);
    },

    /**
     * 로그인
     * Mock 모드: 로컬 사용자 정보 반환
     * 실제 모드: 성공 시 JSESSIONID 쿠키가 자동으로 설정됨
     * @param data - 로그인 정보 (이메일, 비밀번호)
     * @returns 사용자 정보 및 세션 ID
     * @throws {ApiError} 인증 실패 시
     */
    async login(data: LoginRequest): Promise<Omit<LoginResponse, 'user'> & { user: User }> {
        if (config.features.useMockData) {
            // Mock: 간단한 검증
            await new Promise(resolve => setTimeout(resolve, 500));
            if (!data.email || !data.password) {
                throw new Error('이메일과 비밀번호를 입력하세요');
            }
            return {
                success: true,
                message: '로그인 성공',
                user: MOCK_USER,
            };
        }

        const response = await apiPost<LoginResponse>('/api/auth/login', data);

        // Backend(userId) -> Frontend(id) 매핑
        return {
            ...response,
            user: {
                ...response.user,
                id: response.user.userId, // 매핑
            }
        };
    },

    /**
     * 로그아웃
     * Mock 모드: 즉시 성공 반환
     * 실제 모드: JSESSIONID 쿠키가 자동으로 삭제됨
     * @throws {ApiError} 로그아웃 실패 시
     */
    async logout(): Promise<void> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 300));
            return;
        }

        await apiPost<void>('/api/auth/logout');
    },

    /**
     * 현재 로그인한 사용자 정보 조회
     * Mock 모드: 로컬 사용자 정보 반환
     * 실제 모드: 세션 기반 사용자 정보 조회
     * @returns 현재 사용자 정보
     * @throws {ApiError} 인증되지 않은 경우 401 에러
     */
    async getCurrentUser(): Promise<User> {
        if (config.features.useMockData) {
            await new Promise(resolve => setTimeout(resolve, 300));
            return MOCK_USER;
        }

        const response = await apiGet<BackendUser>('/api/auth/me');

        // [BugFix] 빈 객체({})나 잘못된 응답이 올 경우 로그인 상태로 오인하는 문제 방지
        if (!response || !response.userId) {
            throw new Error('Invalid user data');
        }

        return {
            ...response,
            id: response.userId
        };
    },
};

