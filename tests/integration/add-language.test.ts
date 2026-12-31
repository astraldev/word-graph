import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { addLanguage } from '#src/add-language.ts'
import type { FormProvider } from '#src/core/form-provider.ts'
import { WordGraph } from '#src/core/graph.ts'
import type { WordProvider } from '#src/core/word-provider.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { SqliteStore } from '#src/storage/sqlite/sqlite-store.ts'
import { fakeDownloads } from '#tests/support/fake-downloads.ts'

let folder: string
let store: SqliteStore

beforeEach(() => {
  vi.stubGlobal('fetch', fakeDownloads)
  folder = mkdtempSync(join(tmpdir(), 'word-graph-'))
  store = SqliteStore.create(join(folder, 'words.sqlite'))
})

afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(folder, { recursive: true })
})

async function addAll(): Promise<void> {
  for (const language of ['ar', 'en', 'es', 'fr']) {
    await addLanguage(language, { wordProviders, formProviders, store })
  }
}

it('saves nothing when one of the providers fails', async () => {
  const [wordnet] = wordProviders
  const failing: WordProvider = {
    name: 'failing',
    languages: ['es'],
    // oxlint-disable-next-line require-yield
    async *readLinks() {
      throw new Error('No connection')
    },
  }

  await expect(
    addLanguage('es', { wordProviders: [wordnet!, failing], formProviders, store }),
  ).rejects.toThrow('No connection')

  expect(await store.listLanguages()).toEqual([])
})

it('leaves the file as it is when the same languages are added again', async () => {
  await addAll()
  const before = readFileSync(join(folder, 'words.sqlite'))
  await addAll()

  expect(readFileSync(join(folder, 'words.sqlite')).equals(before)).toBe(true)
})

it('adds the forms of a word that another language brought', async () => {
  await addLanguage('en', { wordProviders, formProviders, store })
  await addLanguage('es', { wordProviders, formProviders, store })

  const found = await new WordGraph(store).find({ word: 'hearts', from: 'en', to: 'es' })
  expect(found.words).toEqual(['corazón'])
})

it('adds a language with very many forms', async () => {
  const large: FormProvider = {
    name: 'large',
    languages: ['es'],
    async *readForms() {
      for (let count = 0; count < 200_000; count += 1) {
        yield { spelling: 'corazones', base: 'corazón' }
      }
    },
  }

  await addLanguage('es', { wordProviders, formProviders: [large], store })

  const found = await new WordGraph(store).find({ word: 'corazones', from: 'es', to: 'en' })
  expect(found.words).toEqual(['heart'])
})

it('adds nothing twice when a language is added again', async () => {
  await addLanguage('es', { wordProviders, formProviders, store })
  await addLanguage('es', { wordProviders, formProviders, store })

  const found = await new WordGraph(store).find({ word: 'heart', from: 'en', to: 'es' })
  expect(found.words).toEqual(['corazón'])
})
