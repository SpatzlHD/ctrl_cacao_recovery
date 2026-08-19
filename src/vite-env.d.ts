/// <reference types="vite/client" />

declare const __BUILD_COMMIT__: string

interface ImportMetaEnv {
  readonly VITE_ENABLE_MAINNET_RECOVERY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
