import { rename, rm } from 'node:fs/promises'

import { SqliteStore } from './storage/sqlite/sqlite-store.ts'
import { readWordFiles } from './storage/word-files.ts'

/** Build the database from the text files. An existing one is replaced once the new one is complete. */
export async function buildDatabase(folder: string, path: string): Promise<void> {
  const unfinished = `${path}.new`
  await rm(unfinished, { force: true })

  const store = SqliteStore.create(unfinished)
  await readWordFiles(folder, store)
  store.close()

  await rename(unfinished, path)
}
