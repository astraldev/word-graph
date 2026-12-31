import { H3 } from 'nitro/h3'
import { describe, test } from 'vitest'

import searchPage from '#server/routes/index.get.ts'
import listLanguages from '#server/routes/v1/languages.get.ts'
import findWords from '#server/routes/v1/words.get.ts'
import { compareWithBaseline } from '#tests/support/compare-with-baseline.ts'

const app = new H3()
app.get('/', searchPage)
app.get('/v1/words', findWords)
app.get('/v1/languages', listLanguages)

let count = 0

/** Ask in a way that no answer is stored for yet. The cache keeps one for each `accept` header. */
async function askAnew(path: string, accept: string): Promise<string> {
  count += 1
  const response = await app.request(path, { headers: { accept: `${accept};count=${count}` } })
  return response.text()
}

const lookup = '/v1/words?word=livre&from=fr&to=en'

describe('request', () => {
  test('JSON without a stored answer', async (context) => {
    await compareWithBaseline(context, {
      run: () => askAnew(lookup, 'application/json'),
    })
  })

  test('a page without a stored answer', async (context) => {
    await compareWithBaseline(context, {
      run: () => askAnew(lookup, 'text/html'),
    })
  })

  test('JSON with a stored answer', async (context) => {
    await compareWithBaseline(context, {
      run: async () => (await app.request(lookup)).text(),
    })
  })

  test('an invalid language', async (context) => {
    await compareWithBaseline(context, {
      run: () => askAnew('/v1/words?word=livre&from=fr&to=xx', 'application/json'),
    })
  })
})
