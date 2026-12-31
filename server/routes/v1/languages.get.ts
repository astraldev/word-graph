import { defineHandler } from 'nitro'

import { allowReuse } from '#server/cache.ts'
import { languages } from '#server/word-graph.ts'

/** List the languages that words can be looked up in. */
export default defineHandler((event) => {
  allowReuse(event)
  return {
    languages: languages.map((language) => language.code),
    meta: { count: languages.length },
  }
})
