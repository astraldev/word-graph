import { consola } from 'consola'

import { buildDatabase } from '#src/build-database.ts'
import { databasePath, wordsFolder } from '#src/config.ts'
import { WordFiles } from '#src/word-files.ts'

consola.start(`Building ${databasePath}`)
await buildDatabase(new WordFiles(wordsFolder), databasePath)
consola.success(`Built ${databasePath}`)
