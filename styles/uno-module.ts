import { build } from '@unocss/cli'
import type { NitroModule } from 'nitro/types'

/** Write the styles that the templates use to `public/main.css`, and again when they change. */
export const unoModule: NitroModule = {
  name: 'unocss',
  setup(nitro) {
    // The tests do not look at styles, and watching them would keep the tests from ending.
    if (process.env.VITEST) {
      return
    }
    nitro.hooks.hook('build:before', async () => {
      await build({
        patterns: ['server/index.html'],
        outFile: 'public/main.css',
        watch: nitro.options.dev,
      })
    })
  },
}
