import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { addLanguage } from '#src/add-language.ts'
import { WordGraph } from '#src/core/graph.ts'
import { makeMap } from '#src/make-map.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { SqliteStore } from '#src/storage/sqlite/sqlite-store.ts'
import { fakeDownloads } from '#tests/support/fake-downloads.ts'

const folder = mkdtempSync(join(tmpdir(), 'word-graph-'))
let graph: WordGraph

beforeAll(async () => {
  vi.stubGlobal('fetch', fakeDownloads)
  const store = SqliteStore.create(join(folder, 'words.sqlite'))
  for (const language of ['ar', 'en', 'es', 'fr']) {
    await addLanguage(language, { wordProviders, formProviders, store })
  }
  graph = new WordGraph(store)
})

afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(folder, { recursive: true })
})

it('lists all answers of a word, and leaves out a word without any', async () => {
  const map = await makeMap('animé\nzzz\n', { graph, from: 'fr', to: 'en' })

  expect(map).toEqual({ animé: expect.arrayContaining(['bustling', 'busy']) })
})

it('keeps only the answers that are in the text of the word', async () => {
  const map = await makeMap('animé\tThe bustling terrace of a café.', {
    graph,
    from: 'fr',
    to: 'en',
  })

  expect(map).toEqual({ animé: ['bustling'] })
})

it('finds an answer that the text has in another form', async () => {
  const map = await makeMap('corazones\tTwo hearts beat.', { graph, from: 'es', to: 'en' })

  expect(map).toEqual({ corazones: ['hearts'] })
})

it('joins the answers of a word that comes with several texts', async () => {
  const map = await makeMap('animé\tA bustling café.\nanimé\tA busy café.', {
    graph,
    from: 'fr',
    to: 'en',
  })

  expect(map).toEqual({ animé: ['bustling', 'busy'] })
})
