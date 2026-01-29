// API 공통 타입 정의

/**
 * API 응답 공통 형식
 */
export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message?: string;
}

/**
 * API 에러 형식
 */
export interface ApiError {
    code: string;
    message: string;
    details?: unknown;
    statusCode?: number;
}

/**
 * 페이지네이션 응답
 */
export interface PaginatedResponse<T> {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    hasNext: boolean;
}

/**
 * 페이지네이션 요청 파라미터
 */
export interface PaginationParams {
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}

/**
 * 날짜 범위
 */
export interface DateRange {
    startDate: string;
    endDate: string;
}

/**
 * ID 타입 (문자열 또는 숫자)
 */
export type ID = string | number;

/**
 * 로딩 상태
 */
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

/**
 * 일반적인 상태
 */
export type Status = 'active' | 'inactive' | 'pending' | 'completed';
