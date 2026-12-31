import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { H3 } from 'nitro/h3'
import { afterAll, beforeAll, vi } from 'vitest'

import { addLanguage } from '#src/add-language.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { SqliteStore } from '#src/storage/sqlite/sqlite-store.ts'

import { fakeDownloads } from './fake-downloads.ts'

/** List what a page offers, by the `data-value` that its controls and words carry. */
export function readValues(page: string): string[] {
  return [...page.matchAll(/data-value="([^"]*)"/g)].map(([, value = '']) => value)
}

/** Run the real routes on a database with a few words, for one test file. */
export function useTestApi() {
  const folder = mkdtempSync(join(tmpdir(), 'word-graph-'))
  const databasePath = join(folder, 'words.sqlite')
  const app = new H3({
    onError: async (error, event) => {
      const { default: answerError } = await import('#server/error-handler.ts')
      return answerError(error, event)
    },
  })

  beforeAll(async () => {
    vi.stubGlobal('fetch', fakeDownloads)
    vi.stubEnv('DATABASE_PATH', databasePath)

    const store = SqliteStore.create(databasePath)
    for (const language of ['ar', 'de', 'en', 'es', 'fr']) {
      await addLanguage(language, { wordProviders, formProviders, store })
    }

    // The routes open the database as they load, so they load after it is filled.
    app.get('/', (await import('#server/routes/index.get.ts')).default)
    app.get('/v1/words', (await import('#server/routes/v1/words.get.ts')).default)
    app.get('/v1/languages', (await import('#server/routes/v1/languages.get.ts')).default)
  })

  afterAll(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    rmSync(folder, { recursive: true })
  })

  return {
    /** Open an address the way a browser does. */
    async open(path: string, query: Record<string, string> = {}) {
      const response = await app.request(`${path}?${new URLSearchParams(query)}`, {
        headers: { accept: 'text/html' },
      })
      return {
        status: response.status,
        cache: response.headers.get('cache-control'),
        page: await response.text(),
      }
    },
    async ask(path: string, query: Record<string, string> = {}) {
      const response = await app.request(`${path}?${new URLSearchParams(query)}`)
      return {
        status: response.status,
        cache: response.headers.get('cache-control'),
        body: await response.json(),
      }
    },
  }
}
