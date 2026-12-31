import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, test } from 'vitest'

import { wordsFolder } from '#src/config.ts'
import { MeaningGraph } from '#src/core/graph/meaning-graph.ts'
import type { LanguageWords } from '#src/import/word-files.ts'
import { WordFiles } from '#src/import/word-files.ts'
import { createWords } from '#src/storage.ts'
import { compareWithBaseline } from '#tests/support/compare-with-baseline.ts'

/** Two languages are enough to see a change, and take seconds instead of half a minute. */
const languages = ['ar', 'fr']
const files = new WordFiles(wordsFolder)
const folder = mkdtempSync(join(tmpdir(), 'word-graph-'))

let words: LanguageWords[]
let graph: MeaningGraph

beforeAll(async () => {
  words = await Promise.all(languages.map((language) => files.read(language)))
  graph = new MeaningGraph(words.flatMap(({ links }) => links))
})

afterAll(() => rmSync(folder, { recursive: true }))

describe('import', () => {
  test('read the text files', { timeout: 60_000 }, async (context) => {
    await compareWithBaseline(context, {
      run: () => Promise.all(languages.map((language) => files.read(language))),
      iterations: 5,
    })
  })

  test('link the words', { timeout: 60_000 }, async (context) => {
    await compareWithBaseline(context, {
      run: () => new MeaningGraph(words.flatMap(({ links }) => links)),
      iterations: 5,
    })
  })

  test('write the database', { timeout: 60_000 }, async (context) => {
    let count = 0
    await compareWithBaseline(context, {
      run: () => {
        count += 1
        const writer = createWords(join(folder, `${count}.sqlite`))
        writer.saveWords(graph)
        writer.close()
      },
      iterations: 3,
    })
  })
})
