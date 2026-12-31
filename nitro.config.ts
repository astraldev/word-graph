import { defineConfig } from 'nitro'

import { unoModule } from './styles/uno-module.ts'

export default defineConfig({
  compatibilityDate: '2026-12-31',
  serverDir: './server',
  modules: [unoModule],
  errorHandler: './server/error-handler.ts',
})
