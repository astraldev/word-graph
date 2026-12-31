import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { addLanguage } from '#src/add-language.ts'
import { buildDatabase } from '#src/build-database.ts'
import { WordGraph } from '#src/core/graph.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { SqliteStore } from '#src/storage/sqlite/sqlite-store.ts'
import { writeWordFiles } from '#src/storage/word-files.ts'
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

/** Add languages in this order, and return the path of the database built from their files. */
async function build(name: string, languages: string[]): Promise<string> {
  const store = SqliteStore.create(join(folder, `${name}-import.sqlite`))
  for (const language of languages) {
    await addLanguage(language, { wordProviders, formProviders, store })
  }
  await writeWordFiles(store, join(folder, name))

  const path = join(folder, `${name}.sqlite`)
  await buildDatabase(join(folder, name), path)
  return path
}

it('builds a database that knows the words and their forms', async () => {
  const graph = new WordGraph(SqliteStore.open(await build('words', ['en', 'es'])))

  const word = await graph.find({ word: 'libro', from: 'es', to: 'en' })
  const form = await graph.find({ word: 'corazones', from: 'es', to: 'en' })
  expect(word.words).toEqual(['book'])
  expect(form.words).toEqual(['heart'])
})

it('builds the same database whatever the order of adding was', async () => {
  const one = await build('one', ['ar', 'en', 'es', 'fr'])
  const other = await build('other', ['fr', 'es', 'en', 'ar'])

  expect(readFileSync(one).equals(readFileSync(other))).toBe(true)
})
