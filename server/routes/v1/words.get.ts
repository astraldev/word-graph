import { defineHandler } from 'nitro'
import { getValidatedQuery } from 'nitro/h3'

import { allowReuse } from '#server/cache.ts'
import { renderWordsPage, wantsPage } from '#server/pages.ts'
import { graph, languages } from '#server/word-graph.ts'
import { createWordsQuery } from '#server/words-query.ts'

const WordsQuery = createWordsQuery(languages)

/** Find words that mean the same, best first. A browser gets them as a page. */
export default defineHandler(async (event) => {
  const query = await getValidatedQuery(event, WordsQuery, {
    onError: ({ issues }) => ({
      status: 400,
      message: issues[0]?.message,
      data: { code: 'invalid_parameter', param: readParam(issues[0]?.path) },
    }),
  })

  const { words, ...details } = await graph.find(query)
  allowReuse(event)

  if (wantsPage(event)) {
    return renderWordsPage(event, { query, words })
  }
  event.res.headers.set('vary', 'accept')
  return { words, meta: { ...query, count: words.length, ...details } }
})

function readParam(path: readonly unknown[] = []): unknown {
  const [first] = path
  return first && typeof first === 'object' && 'key' in first ? first.key : first
}
