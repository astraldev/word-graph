import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, test } from 'vitest'

import { wordsFolder } from '#src/config.ts'
import type { StoredLink } from '#src/core/contracts/word-provider.ts'
import { MeaningGraph } from '#src/core/graph/meaning-graph.ts'
import { WordFiles } from '#src/import/word-files.ts'
import { createWords } from '#src/storage.ts'
import { compareWithBaseline } from '#tests/support/compare-with-baseline.ts'

/** Two languages are enough to see a change, and take seconds instead of half a minute. */
const languages = ['ar', 'fr']
const files = new WordFiles(wordsFolder)
const folder = mkdtempSync(join(tmpdir(), 'word-graph-'))

let links: StoredLink[][]
let graph: MeaningGraph

beforeAll(async () => {
  links = await readLinks()
  graph = await MeaningGraph.create(batch(links))
})

afterAll(() => rmSync(folder, { recursive: true }))

async function* readAll(): AsyncGenerator<StoredLink[]> {
  for (const language of languages) {
    yield* files.readLinks(language)
  }
}

function readLinks(): Promise<StoredLink[][]> {
  return Array.fromAsync(readAll())
}

async function* batch(batches: StoredLink[][]): AsyncGenerator<StoredLink[]> {
  yield* batches
}

describe('import', () => {
  test('read the text files', { timeout: 60_000 }, async (context) => {
    await compareWithBaseline(context, {
      run: readLinks,
      iterations: 5,
    })
  })

  test('link the words', { timeout: 60_000 }, async (context) => {
    await compareWithBaseline(context, {
      run: () => MeaningGraph.create(batch(links)),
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
