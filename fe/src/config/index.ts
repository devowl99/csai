/**
 * 애플리케이션 설정
 */

const getEnvBoolean = (value: string | undefined, defaultValue: boolean = false): boolean => {
    if (!value) return defaultValue;
    return value === 'true' || value === '1';
};

const getRuntimeConfig = (key: string, defaultValue: boolean): boolean => {
    // 1. Check URL parameters first (highest priority)
    if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.has(key)) {
            return urlParams.get(key) === 'true';
        }
    }

    // 2. Check localStorage (persistence)
    if (typeof window !== 'undefined') {
        const stored = localStorage.getItem(key);
        if (stored !== null) {
            return stored === 'true';
        }
    }

    // 3. Fallback to Env / Default
    return defaultValue;
};

export const config = {
    /**
     * API 설정
     */
    api: {
        baseUrl: "http://i14a405.p.ssafy.io", // 배포용
        // baseUrl: "http://localhost:8080", // 로컬용
        wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:8080',
        aiUrl: import.meta.env.VITE_AI_API_URL || 'http://localhost:8000',
        timeout: 10000, // 10초
    },

    /**
     * 기능 플래그
     */
    features: {
        // useMockData 우선순위: URL -> localStorage -> Env -> Default(false - 배포용)
        get useMockData() {
            return getRuntimeConfig('useMockData', getEnvBoolean(import.meta.env.VITE_USE_MOCK_DATA, false));
        },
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
    /**
     * 로그 레벨
     */
    logLevel: import.meta.env.VITE_LOG_LEVEL || 'info',

    /**
     * 설정을 런타임에 변경하고 저장
     */
    setRuntimeConfig: (key: string, value: boolean) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem(key, String(value));
            window.location.reload(); // 변경 사항 적용을 위해 새로고침
        }
    }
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
