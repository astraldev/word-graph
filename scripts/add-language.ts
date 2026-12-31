import { defineCommand, runMain } from 'citty'
import { consola } from 'consola'

import { addLanguage } from '#src/add-language.ts'
import { buildDatabase } from '#src/build-database.ts'
import { databasePath, wordsFolder } from '#src/config.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { WordFiles } from '#src/word-files.ts'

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
