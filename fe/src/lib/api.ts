import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { ApiError, ApiErrorResponse } from '@/types/api';
import { config } from '@/config';

/**
 * Axios 인스턴스 - 모든 API 호출에 사용
 */
export const apiClient = axios.create({
    baseURL: config.api.baseUrl,
    timeout: config.api.timeout,
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true,  // 🔥 세션 쿠키 자동 전송 (Session 기반 인증)
});

// 요청 인터셉터 (선택사항 - 로깅용)
apiClient.interceptors.request.use(
    (config) => {
        console.log(`[API Request] ${config.method?.toUpperCase()} ${config.url}`);
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// 응답 인터셉터 (에러 처리)
apiClient.interceptors.response.use(
    (response) => {
        console.log(`[API Response] ${response.status} ${response.config.url}`);
        return response;
    },
    (error: AxiosError<ApiErrorResponse>) => {
        console.error('[API Error]', error);
        console.error('[API Error Response Data]', error.response?.data);
        console.error('[API Error Response Data Type]', typeof error.response?.data);

        // 401 Unauthorized - 로그인 페이지로 리다이렉트
        if (error.response?.status === 401) {
            // 로그인 페이지로 이동 (NavigationContext 사용)
            window.dispatchEvent(new CustomEvent('unauthorized'));
        }

        // 에러 응답 처리
        // 문자열 응답도 처리할 수 있도록 개선
        let message: string;
        if (typeof error.response?.data === 'string') {
            message = error.response.data;
        } else if (error.response?.data?.message) {
            message = error.response.data.message;
        } else {
            message = `서버 오류가 발생했습니다. (Status: ${error.response?.status || 'Network Error'})`;
        }
        const statusCode = error.response?.status;

        throw new ApiError(message, statusCode);
    }
);

// ============================================
// API 호출 헬퍼 함수
// ============================================

export async function apiCall<T>(
    endpoint: string,
    options?: AxiosRequestConfig
): Promise<T> {
    const response = await apiClient.request<T>({
        url: endpoint,
        ...options,
    });

    return response.data;
}

// GET 요청
export async function apiGet<T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> {
    return apiCall<T>(endpoint, { method: 'GET', ...config });
}

// POST 요청
export async function apiPost<T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
): Promise<T> {
    return apiCall<T>(endpoint, { method: 'POST', data, ...config });
}

// PUT 요청
export async function apiPut<T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
): Promise<T> {
    return apiCall<T>(endpoint, { method: 'PUT', data, ...config });
}

// PATCH 요청
export async function apiPatch<T>(
    endpoint: string,
    data?: unknown,
    config?: AxiosRequestConfig
): Promise<T> {
    return apiCall<T>(endpoint, { method: 'PATCH', data, ...config });
}

// DELETE 요청
export async function apiDelete<T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> {
    return apiCall<T>(endpoint, { method: 'DELETE', ...config });
}
