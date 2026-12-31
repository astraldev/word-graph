import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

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

it('builds the same database whatever the order of adding was', async () => {
  const one = await buildWords(join(folder, 'one'), ['ar', 'en', 'es', 'fr'])
  const other = await buildWords(join(folder, 'other'), ['fr', 'es', 'en', 'ar'])

  expect(readFileSync(one).equals(readFileSync(other))).toBe(true)
})

it('builds the same database when the same languages are added again', async () => {
  const path = await buildWords(folder, ['ar', 'en', 'es', 'fr'])
  const before = readFileSync(path)
  await buildWords(folder, ['ar', 'en', 'es', 'fr'])

  expect(readFileSync(path).equals(before)).toBe(true)
})
