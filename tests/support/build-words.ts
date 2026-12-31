import { join } from 'node:path'

import { addLanguage } from '#src/import/add-language.ts'
import { buildDatabase } from '#src/import/build-database.ts'
import { WordFiles } from '#src/import/word-files.ts'
import { formProviders, wordProviders } from '#src/providers.ts'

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
