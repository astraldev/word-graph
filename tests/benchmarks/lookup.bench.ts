import { describe, test } from 'vitest'

import { databasePath } from '#src/config.ts'
import { WordGraph } from '#src/core/graph/word-graph.ts'
import { makeMap } from '#src/make-map.ts'
import { openWords } from '#src/storage.ts'
import { compareWithBaseline } from '#tests/support/compare-with-baseline.ts'

const graph = new WordGraph(openWords(databasePath))

describe('look up', () => {
  test('a listed word', async (context) => {
    const query = { word: 'livre', from: 'fr', to: 'en' }
    await compareWithBaseline(context, { run: () => graph.find(query) })
  })

  test('a word form', async (context) => {
    const query = { word: 'mangeaient', from: 'fr', to: 'en' }
    await compareWithBaseline(context, { run: () => graph.find(query) })
  })

  test('an unknown word', async (context) => {
    const query = { word: 'zzz', from: 'fr', to: 'en' }
    await compareWithBaseline(context, {
      run: () => graph.find(query),
    })
  })

  test('the words of a sentence in its translation', async (context) => {
    const text = 'Marie is seated at the bustling terrace of a café.'
    const lines = ['assise', 'terrasse', 'café', 'animé'].map((word) => `${word}\t${text}`)
    await compareWithBaseline(context, {
      run: () => makeMap(lines.join('\n'), { graph, from: 'fr', to: 'en' }),
    })
  })
})
