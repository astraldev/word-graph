import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { serverFetch } from 'nitro'
import { afterAll, beforeAll, vi } from 'vitest'

import { buildWords } from './build-words.ts'
import { fakeDownloads } from './fake-downloads.ts'

/** The languages that the test database has. */
export const testLanguages = ['ar', 'de', 'en', 'es', 'fr']

/** List what a page offers, by the `data-value` that its controls and words carry. */
export function readValues(page: string): string[] {
  return [...page.matchAll(/data-value="([^"]*)"/g)].map(([, value = '']) => value)
}

/** Run the app on a database with a few words, for one test file. */
export function useTestApi() {
  const folder = mkdtempSync(join(tmpdir(), 'word-graph-'))

  // The app opens the database at the first request, so the database is made before.
  beforeAll(async () => {
    vi.stubGlobal('fetch', fakeDownloads)
    vi.stubEnv('DATABASE_PATH', await buildWords(folder, testLanguages))
    vi.unstubAllGlobals()
  })

  afterAll(() => {
    vi.unstubAllEnvs()
    rmSync(folder, { recursive: true })
  })

  return {
    /** Open an address the way a browser does. */
    async open(path: string, query: Record<string, string> = {}) {
      const response = await serverFetch(`${path}?${new URLSearchParams(query)}`, {
        headers: { accept: 'text/html' },
        redirect: 'manual',
      })
      return {
        status: response.status,
        location: response.headers.get('location'),
        page: await response.text(),
      }
    },
    async ask(path: string, query: Record<string, string> = {}) {
      const response = await serverFetch(`${path}?${new URLSearchParams(query)}`)
      return {
        status: response.status,
        cache: response.headers.get('cache-control'),
        body: await response.json(),
      }
    },
  }
}
