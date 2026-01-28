/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_ENV: string;
  readonly VITE_ENABLE_AI_FEEDBACK: string;
  readonly VITE_ENABLE_VIDEO_RECORDING: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
