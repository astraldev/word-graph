import { rename, rm } from 'node:fs/promises'

import { MeaningGraph } from '#src/core/graph/meaning-graph.ts'
import { createWords } from '#src/storage.ts'

import type { WordFiles } from './word-files.ts'

/** Build the database from the text files. An existing one is replaced once the new one is complete. */
export async function buildDatabase(files: WordFiles, path: string): Promise<void> {
  const unfinished = `${path}.new`
  await rm(unfinished, { force: true })

  const languages = await files.listLanguages()
  const words = await Promise.all(languages.map((language) => files.read(language)))
  const graph = new MeaningGraph(words.flatMap(({ links }) => links))

  const writer = createWords(unfinished)
  writer.saveWords(graph)
  for (const [index, language] of languages.entries()) {
    writer.saveForms(language, words[index]?.forms ?? [])
  }
  writer.close()

  await rename(unfinished, path)
}
