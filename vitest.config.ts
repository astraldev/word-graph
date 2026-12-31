import { nitro } from 'nitro/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [nitro()],
  test: {
    include: ['tests/integration/**/*.test.ts'],
    benchmark: { include: ['tests/benchmarks/*.bench.ts'] },
  },
})
