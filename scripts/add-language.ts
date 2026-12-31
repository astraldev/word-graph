import { defineCommand, runMain } from 'citty'
import { consola } from 'consola'

import { addLanguage } from '#src/add-language.ts'
import { databasePath } from '#src/config.ts'
import { providers } from '#src/providers.ts'
import { SqliteStore } from '#src/storage/sqlite/sqlite-store.ts'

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
    const available = new Set(providers.flatMap((provider) => provider.languages))
    const unknown = args._.filter((language) => !available.has(language))
    if (unknown.length > 0) {
      consola.error(
        `No words for ${unknown.join(', ')}. Use any of: ${[...available].toSorted().join(' ')}`,
      )
      process.exitCode = 1
      return
    }

    const store = SqliteStore.create(databasePath)
    for (const language of args._) {
      consola.start(`Adding ${language}`)
      await addLanguage(language, { providers, store })
      consola.success(`Added ${language}`)
    }
  },
})

await runMain(command)
