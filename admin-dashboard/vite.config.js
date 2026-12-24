import { sentryVitePlugin } from '@sentry/bundler-plugins/vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Lets Sentry show our own lines of code in an error. The map of them is sent there while building and is
  // not put on the website. Without the token (on your own computer, for one) this step is left out.
  const authToken = loadEnv(mode, import.meta.dirname, '').SENTRY_AUTH_TOKEN
  return {
    plugins: [
      react(),
      tailwindcss(),
      authToken && sentryVitePlugin({ org: 'sino-h7', project: 'sinoticket-web', authToken, telemetry: false, release: { setCommits: false } }),
    ],
  }
})
