import { build } from '@unocss/cli'
import type { NitroModule } from 'nitro/types'

/** Write the styles that the templates use to `public/main.css`, and again when they change. */
export const unoModule: NitroModule = {
  name: 'unocss',
  setup(nitro) {
    nitro.hooks.hook('build:before', async () => {
      await build({
        patterns: ['server/templates/*.html'],
        outFile: 'public/main.css',
        watch: nitro.options.dev,
      })
    })
  },
}
