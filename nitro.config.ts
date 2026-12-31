import { defineConfig } from 'nitro'

import { unoModule } from './styles/uno-module.ts'

export default defineConfig({
  compatibilityDate: '2026-12-31',
  serverDir: './server',
  modules: [unoModule],
  compressPublicAssets: true,
  routeRules: {
    '/fonts/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
  },
  renderer: { template: './server/index.html' },
  errorHandler: './server/error-handler.ts',
})
