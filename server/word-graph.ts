import { existsSync } from 'node:fs'

import { databasePath } from '#src/config.ts'
import { WordGraph } from '#src/core/graph.ts'
import { SqliteStore } from '#src/storage/sqlite/sqlite-store.ts'

if (!existsSync(databasePath)) {
  throw new Error(
    `No database at ${databasePath}. Run \`pnpm add-language en es\` to make one.`,
  )
}

export const graph = new WordGraph(SqliteStore.open(databasePath))

/** Read once, because this goes through every word. A new language needs a restart. */
export const languages = await graph.listLanguages()
