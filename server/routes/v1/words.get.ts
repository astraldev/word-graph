import { defineCachedHandler } from 'nitro/cache'
import { getValidatedQuery } from 'nitro/h3'

import { wantsPage } from '#server/pages/wants-page.ts'
import { renderWordsPage } from '#server/pages/words/words.ts'
import { graph, languages } from '#server/word-graph.ts'
import { createWordsQuery } from '#server/words-query.ts'

const WordsQuery = createWordsQuery(languages)

/** Find words that mean the same, best first. A browser gets them as a page. */
export default defineCachedHandler(
  async (event) => {
    const query = await getValidatedQuery(event, WordsQuery, {
      onError: ({ issues }) => ({
        status: 400,
        message: issues[0]?.message,
        data: { code: 'invalid_parameter', param: readParam(issues[0]?.path) },
      }),
    })

    const { words, ...details } = await graph.find(query)

    if (wantsPage(event)) {
      return renderWordsPage(event, { query, words })
    }
    return { words, meta: { ...query, count: words.length, ...details } }
  },
  {
    maxAge: 86_400,
    // All of the query, so that an unknown parameter is still refused.
    allowQuery: true,
    varies: ['accept'],
  },
)

function readParam(path: readonly unknown[] = []): unknown {
  const [first] = path
  return first && typeof first === 'object' && 'key' in first ? first.key : first
}
