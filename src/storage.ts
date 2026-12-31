import type { WordStore } from './core/contracts/word-store.ts'
import type { WordWriter } from './core/contracts/word-writer.ts'
import { SqliteStore } from './storage/sqlite/sqlite-store.ts'
import { SqliteWriter } from './storage/sqlite/sqlite-writer.ts'

/** Open the words to look them up. Throws when there are none at this path. */
export function openWords(path: string): WordStore {
  return SqliteStore.open(path)
}

/** Create an empty storage at this path, to fill it with words. */
export function createWords(path: string): WordWriter {
  return SqliteWriter.create(path)
}
