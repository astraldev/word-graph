import { defineHandler } from 'nitro'

import { languages } from '#server/word-graph.ts'

/** List the languages that words can be looked up in. */
export default defineHandler(() => ({
  languages: languages.map((language) => language.code),
  meta: { count: languages.length },
}))
