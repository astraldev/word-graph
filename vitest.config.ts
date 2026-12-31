import { readFile } from 'node:fs/promises'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    benchmark: { include: ['tests/benchmarks/*.bench.ts'] },
  },
  plugins: [
    {
      // Nitro imports a template as text by itself.
      name: 'html-as-text',
      enforce: 'pre',
      async load(id) {
        return id.endsWith('.html')
          ? `export default ${JSON.stringify(await readFile(id, 'utf8'))}`
          : null
      },
    },
  ],
})
