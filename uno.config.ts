import { readFile } from 'node:fs/promises'

import { defineConfig, presetWind4 } from 'unocss'

export default defineConfig({
  presets: [presetWind4({ preflights: { reset: true } })],

  // The values are in `styles/base.css`, where dark mode changes them.
  configDeps: ['styles/base.css'],
  preflights: [{ getCSS: () => readFile('styles/base.css', 'utf8') }],
  theme: {
    colors: {
      background: 'var(--background)',
      text: 'var(--text)',
      quiet: 'var(--text-quiet)',
      line: 'var(--line)',
    },
    font: {
      sans: "Geom, 'Readex Pro', system-ui, sans-serif",
    },
  },

  /** A name for each part that the pages share. */
  shortcuts: {
    page: 'mx-auto min-h-svh max-w-md flex flex-col gap-10 bg-background px-5 pt-[14vh] pb-6 font-sans text-text',
    focus: 'outline-2 outline-offset-2 outline-transparent focus-visible:outline-current',

    field: 'flex items-center gap-4 border-b border-line focus-within:border-text',
    'field-input':
      'min-w-0 flex-1 bg-transparent py-2 text-xl outline-none placeholder:text-quiet',
    button: 'focus min-h-11 cursor-pointer rounded-sm font-medium',
    menu: 'relative self-start',
    'menu-field':
      'focus min-h-9 cursor-pointer appearance-none rounded-sm bg-transparent pe-5 text-text',

    best: 'text-2xl font-medium wrap-anywhere',
    words: 'flex flex-wrap gap-x-4 gap-y-1',
    'word-link': 'focus rounded-sm underline-offset-4 hover:underline',
    more: 'focus w-fit cursor-pointer rounded-sm py-2 text-quiet',
  },
})
