import { consola } from 'consola'

import { buildDatabase } from '#src/build-database.ts'
import { databasePath, wordsFolder } from '#src/config.ts'

consola.start(`Building ${databasePath}`)
await buildDatabase(wordsFolder, databasePath)
consola.success(`Built ${databasePath}`)
