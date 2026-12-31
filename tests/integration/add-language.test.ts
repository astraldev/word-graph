import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { addLanguage } from '#src/add-language.ts'
import { WordGraph } from '#src/core/graph.ts'
import type { WordProvider } from '#src/core/word-provider.ts'
import { providers } from '#src/providers.ts'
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

it('saves nothing when one of the providers fails', async () => {
  const [wordnet] = providers
  const failing: WordProvider = {
    name: 'failing',
    languages: ['es'],
    // oxlint-disable-next-line require-yield
    async *readLinks() {
      throw new Error('No connection')
    },
  }

  await expect(addLanguage('es', { providers: [wordnet!, failing], store })).rejects.toThrow(
    'No connection',
  )

  expect(await store.listLanguages()).toEqual([])
})

it('adds nothing twice when a language is added again', async () => {
  await addLanguage('es', { providers, store })
  await addLanguage('es', { providers, store })

  const found = await new WordGraph(store).find({ word: 'heart', from: 'en', to: 'es' })
  expect(found.words).toEqual(['corazón'])
})
