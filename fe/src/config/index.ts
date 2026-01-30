/**
 * 애플리케이션 설정
 */

const getEnvBoolean = (value: string | undefined, defaultValue: boolean = false): boolean => {
    if (!value) return defaultValue;
    return value === 'true' || value === '1';
};

export const config = {
    /**
     * API 설정
     */
    api: {
        baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080',
        wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:8080',
        aiUrl: import.meta.env.VITE_AI_API_URL || 'http://localhost:8000',
        timeout: 10000, // 10초
    },

    /**
     * 기능 플래그
     */
    features: {
        // useMockData: getEnvBoolean(import.meta.env.VITE_USE_MOCK_DATA, true),
        useMockData: false, // 강제로 Real API 사용
        enableAIFeedback: getEnvBoolean(import.meta.env.VITE_ENABLE_AI_FEEDBACK, false),
        enableVideoRecording: getEnvBoolean(import.meta.env.VITE_ENABLE_VIDEO_RECORDING, false),
    },

    /**
     * 개발 모드
     */
    isDevelopment: import.meta.env.DEV,
    isProduction: import.meta.env.PROD,

    /**
     * 로그 레벨
     */
    logLevel: import.meta.env.VITE_LOG_LEVEL || 'info',
} as const;

/**
 * 환경 변수 검증
 */
export const validateConfig = (): void => {
    if (!config.api.baseUrl) {
        console.warn('VITE_API_BASE_URL is not set, using default');
    }

    if (config.isDevelopment) {
        console.log('🔧 Development mode enabled');
        console.log('📦 Config:', config);
    }
};

// 초기화 시 검증 실행
validateConfig();
