import { serverFetch } from 'nitro'
import { describe, test } from 'vitest'

import { compareWithBaseline } from '#tests/support/compare-with-baseline.ts'

const lookup = '/v1/words?word=livre&from=fr&to=en'
let count = 0

async function ask(path: string, accept = 'application/json'): Promise<string> {
  const response = await serverFetch(path, { headers: { accept } })
  return response.text()
}

/** Ask in a way that no answer is stored for yet. The cache keeps one for each `accept` header. */
function askAnew(path: string): Promise<string> {
  count += 1
  return ask(path, `application/json;count=${count}`)
}

describe('request', () => {
  test('JSON without a stored answer', async (context) => {
    await compareWithBaseline(context, { run: () => askAnew(lookup) })
  })

  test('JSON with a stored answer', async (context) => {
    await compareWithBaseline(context, { run: () => ask(lookup) })
  })

  test('a page', async (context) => {
    await compareWithBaseline(context, { run: () => ask('/?word=livre&from=fr&to=en') })
  })

  test('an invalid language', async (context) => {
    await compareWithBaseline(context, {
      run: () => askAnew('/v1/words?word=livre&from=fr&to=xx'),
    })
  })
})
