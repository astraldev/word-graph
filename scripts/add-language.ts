import { existsSync } from 'node:fs'

import { defineCommand, runMain } from 'citty'
import { consola } from 'consola'

import { addLanguage } from '#src/add-language.ts'
import { buildDatabase } from '#src/build-database.ts'
import { databasePath, wordsFolder } from '#src/config.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { SqliteStore } from '#src/storage/sqlite/sqlite-store.ts'
import { writeWordFiles } from '#src/storage/word-files.ts'

const command = defineCommand({
  meta: {
    name: 'add-language',
    description: 'Download the words of one or more languages and add them to the database',
  },
  args: {
    languages: {
      type: 'positional',
      description: 'Language codes, such as `ar es`',
      required: true,
    },
  },
  async run({ args }) {
    const available = new Set(wordProviders.flatMap((provider) => provider.languages))
    const unknown = args._.filter((language) => !available.has(language))
    if (unknown.length > 0) {
      consola.error(
        `No words for ${unknown.join(', ')}. Use any of: ${[...available].toSorted().join(' ')}`,
      )
      process.exitCode = 1
      return
    }

    if (!existsSync(databasePath) && existsSync(wordsFolder)) {
      await buildDatabase(wordsFolder, databasePath)
    }
    const store = SqliteStore.create(databasePath)
    for (const language of args._) {
      consola.start(`Adding ${language}`)
      await addLanguage(language, { wordProviders, formProviders, store })
      consola.success(`Added ${language}`)
    }

    // The order of adding must not matter, so the database is always built from the sorted files.
    consola.start(`Writing the words to ${wordsFolder}`)
    await writeWordFiles(store, wordsFolder)
    store.close()
    await buildDatabase(wordsFolder, databasePath)
    consola.success('Done')
  },
})

await runMain(command)
