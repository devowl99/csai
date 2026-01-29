/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_WS_URL: string;
  readonly VITE_AI_API_URL: string;
  readonly VITE_ENV: string;
  readonly VITE_USE_MOCK_DATA: string;
  readonly VITE_ENABLE_AI_FEEDBACK: string;
  readonly VITE_ENABLE_VIDEO_RECORDING: string;
  readonly VITE_LOG_LEVEL: string;
  readonly VITE_WEBRTC_STUN_SERVER: string;
  readonly VITE_WEBRTC_TURN_SERVER: string;
  readonly VITE_WEBRTC_TURN_USERNAME: string;
  readonly VITE_WEBRTC_TURN_CREDENTIAL: string;
  readonly VITE_GOOGLE_CLIENT_ID: string;
  readonly VITE_GITHUB_CLIENT_ID: string;
  readonly VITE_KAKAO_CLIENT_ID: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
