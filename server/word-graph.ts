import { existsSync } from 'node:fs'

import { databasePath } from '#src/config.ts'
import { WordGraph } from '#src/core/graph/word-graph.ts'
import { openWords } from '#src/storage.ts'

if (!existsSync(databasePath)) {
  throw new Error(`No database at ${databasePath}. Run \`pnpm build-database\` to make one.`)
}

export const graph = new WordGraph(openWords(databasePath))

/** Read once, because this goes through every word. A new language needs a restart. */
export const languages = await graph.listLanguages()
