import { rename, rm } from 'node:fs/promises'

import type { StoredLink } from '#src/core/contracts/word-provider.ts'
import { MeaningGraph } from '#src/core/graph/meaning-graph.ts'
import { createWords } from '#src/storage.ts'

import type { WordFiles } from './word-files.ts'

/**
 * Build the database from the text files. It is built beside the old one, which people may be using, and takes
 * its place once it is complete.
 */
export async function buildDatabase(files: WordFiles, path: string): Promise<void> {
  const unfinished = `${path}.new`
  await rm(unfinished, { force: true })

  const languages = await files.listLanguages()
  const graph = await MeaningGraph.create(readAllLinks(files, languages))

  const writer = createWords(unfinished)
  writer.saveWords(graph)
  for (const language of languages) {
    for await (const forms of files.readForms(language)) {
      writer.saveForms(language, forms)
    }
  }
  writer.close()

  await rename(unfinished, path)
}

/** Read language by language, because `MeaningGraph` numbers the words in that order. */
async function* readAllLinks(
  files: WordFiles,
  languages: string[],
): AsyncGenerator<StoredLink[]> {
  for (const language of languages) {
    yield* files.readLinks(language)
  }
}
