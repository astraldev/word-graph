import { consola } from 'consola'

import { databasePath, wordsFolder } from '#src/config.ts'
import { buildDatabase } from '#src/import/build-database.ts'
import { WordFiles } from '#src/import/word-files.ts'

consola.start(`Building ${databasePath}`)
await buildDatabase(new WordFiles(wordsFolder), databasePath)
consola.success(`Built ${databasePath}`)
