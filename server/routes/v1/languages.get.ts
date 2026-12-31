import { defineCachedHandler } from 'nitro/cache'

import { languages } from '#server/word-graph.ts'

/** List the languages that words can be looked up in. */
export default defineCachedHandler(
  () => ({
    languages: languages.map((language) => language.code),
    meta: { count: languages.length },
  }),
  { maxAge: 86_400 },
)
