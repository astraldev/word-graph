import { defineCachedHandler } from 'nitro/cache'
import { getValidatedQuery, redirect } from 'nitro/h3'

import { graph } from '#server/word-graph.ts'
import { WordsQuery } from '#server/words-query.ts'

/** Find words that mean the same, best first. A browser is sent to the page with the same question. */
export default defineCachedHandler(
  async (event) => {
    if (event.req.headers.get('accept')?.includes('text/html')) {
      return redirect(`/${event.url.search}`)
    }

    const query = await getValidatedQuery(event, WordsQuery, {
      onError: ({ issues }) => ({
        status: 400,
        message: issues[0]?.message,
        data: { code: 'invalid_parameter', param: readParam(issues[0]?.path) },
      }),
    })

    const { words, ...details } = await graph.find(query)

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
