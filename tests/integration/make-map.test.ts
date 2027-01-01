import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { WordGraph } from '#src/core/graph/word-graph.ts'
import { makeMap } from '#src/make-map.ts'
import { openWords } from '#src/storage.ts'
import { buildWords } from '#tests/support/build-words.ts'
import { fakeDownloads } from '#tests/support/fake-downloads.ts'

const folder = mkdtempSync(join(tmpdir(), 'word-graph-'))
let graph: WordGraph

beforeAll(async () => {
  vi.stubGlobal('fetch', fakeDownloads)
  const path = await buildWords(folder, ['ar', 'en', 'es', 'fr'])
  graph = new WordGraph(openWords(path))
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

it('finds a word that has short words joined to it', async () => {
  const map = await makeMap('والكتاب', { graph, from: 'ar', to: 'es' })

  expect(map).toEqual({ والكتاب: ['libro'] })
})

it('finds an answer that the text joins to short words', async () => {
  const map = await makeMap('libro\tقرأت والكتاب', { graph, from: 'es', to: 'ar' })

  expect(map).toEqual({ libro: ['والكتاب'] })
})

it('finds a word joined to another by a hyphen', async () => {
  const map = await makeMap('livre-ci', { graph, from: 'fr', to: 'en' })

  expect(map).toEqual({ 'livre-ci': expect.arrayContaining(['book']) })
})

it('finds an answer that the text joins to another word by a hyphen', async () => {
  const map = await makeMap('book\tLe livre-ci est là.', { graph, from: 'en', to: 'fr' })

  expect(map).toEqual({ book: ['livre-ci'] })
})

it('joins the answers of a word that comes with several texts', async () => {
  const map = await makeMap('animé\tA bustling café.\nanimé\tA busy café.', {
    graph,
    from: 'fr',
    to: 'en',
  })

  expect(map).toEqual({ animé: ['bustling', 'busy'] })
})
