import { join } from 'node:path'

import { addLanguage } from '#src/add-language.ts'
import { buildDatabase } from '#src/build-database.ts'
import { formProviders, wordProviders } from '#src/providers.ts'
import { WordFiles } from '#src/word-files.ts'

/** Add languages in this order, and return the path of the database built from their files. */
export async function buildWords(folder: string, languages: string[]): Promise<string> {
  const files = new WordFiles(join(folder, 'data'))
  for (const language of languages) {
    await addLanguage(language, { wordProviders, formProviders, files })
  }
  const path = join(folder, 'words.sqlite')
  await buildDatabase(files, path)
  return path
}
