import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  define: {
    __BUILD_COMMIT__: JSON.stringify(
      process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local',
    ),
  },
  plugins: [
    react(),
  ],
  resolve: {
    alias: [
      {
        find: /^crypto$/,
        replacement: fileURLToPath(new URL('./src/shims/crypto.ts', import.meta.url)),
      },
      {
        find: /^process$/,
        replacement: fileURLToPath(
          new URL('./node_modules/process/browser.js', import.meta.url),
        ),
      },
      {
        find: /^util$/,
        replacement: fileURLToPath(
          new URL('./node_modules/util/util.js', import.meta.url),
        ),
      },
    ],
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
