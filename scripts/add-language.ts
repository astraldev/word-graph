import { defineCommand, runMain } from 'citty'
import { consola } from 'consola'
import { difference, uniq } from 'es-toolkit'

import { databasePath, wordsFolder } from '#src/config.ts'
import { addLanguage } from '#src/import/add-language.ts'
import { buildDatabase } from '#src/import/build-database.ts'
import { WordFiles } from '#src/import/word-files.ts'
import { formProviders, wordProviders } from '#src/providers.ts'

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
    const available = uniq(wordProviders.flatMap((provider) => provider.languages))
    const unknown = difference(args._, available)
    if (unknown.length > 0) {
      consola.error(
        `No words for ${unknown.join(', ')}. Use any of: ${available.toSorted().join(' ')}`,
      )
      process.exitCode = 1
      return
    }

    const files = new WordFiles(wordsFolder)
    for (const language of args._) {
      consola.start(`Adding ${language}`)
      await addLanguage(language, { wordProviders, formProviders, files })
      consola.success(`Added ${language}`)
    }

    consola.start('Linking all words')
    await buildDatabase(files, databasePath)
    consola.success(`Built ${databasePath}`)
  },
})

await runMain(command)
