import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { FormProvider } from '#src/core/contracts/form-provider.ts'
import type { WordProvider } from '#src/core/contracts/word-provider.ts'
import { WordGraph } from '#src/core/graph/word-graph.ts'
import { addLanguage } from '#src/import/add-language.ts'
import { buildDatabase } from '#src/import/build-database.ts'
import { WordFiles } from '#src/import/word-files.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { openWords } from '#src/storage.ts'
import { buildWords } from '#tests/support/build-words.ts'
import { fakeDownloads } from '#tests/support/fake-downloads.ts'

let folder: string

beforeEach(() => {
  vi.stubGlobal('fetch', fakeDownloads)
  folder = mkdtempSync(join(tmpdir(), 'word-graph-'))
})

afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(folder, { recursive: true })
})

it('saves nothing when one of the providers fails', async () => {
  const [wordnet] = wordProviders
  const files = new WordFiles(join(folder, 'data'))
  const failing: WordProvider = {
    name: 'failing',
    languages: ['es'],
    // oxlint-disable-next-line require-yield
    async *readLinks() {
      throw new Error('No connection')
    },
  }

  await expect(
    addLanguage('es', { wordProviders: [wordnet!, failing], formProviders, files }),
  ).rejects.toThrow('No connection')

  expect(await files.listLanguages()).toEqual([])
})

it('adds the forms of a word that another language brought', async () => {
  const graph = new WordGraph(openWords(await buildWords(folder, ['en', 'es'])))

  const found = await graph.find({ word: 'hearts', from: 'en', to: 'es' })
  expect(found.words).toEqual(['corazón'])
})

it('adds a language with very many forms', async () => {
  const files = new WordFiles(join(folder, 'data'))
  const path = join(folder, 'words.sqlite')
  const large: FormProvider = {
    name: 'large',
    languages: ['es'],
    async *readForms() {
      for (let count = 0; count < 200_000; count += 1) {
        yield { spelling: 'corazones', base: 'corazón' }
      }
    },
  }

  await addLanguage('es', { wordProviders, formProviders: [large], files })
  await buildDatabase(files, path)

  const graph = new WordGraph(openWords(path))
  const found = await graph.find({ word: 'corazones', from: 'es', to: 'en' })
  expect(found.words).toEqual(['heart'])
})
