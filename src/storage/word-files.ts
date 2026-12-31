import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { WordStore } from '#src/core/word-store.ts'

/** A word, and one of its meanings or forms. */
interface Entry {
  word: string
  item: string
  provider: string
}

/**
 * Write all words as text, such as `ar/words/wordnet.tsv` and `ar/forms/unimorph.tsv`. A line has a
 * word and then its meanings, or a base word and then its forms. Everything is sorted, so equal
 * words give equal files.
 */
export async function writeWordFiles(store: WordStore, folder: string): Promise<void> {
  for (const { code } of await store.listLanguages()) {
    const links = await store.listLinks(code)
    await writeEntries(
      join(folder, code, 'words'),
      links.map(({ spelling, meaning, provider }) => ({
        word: spelling,
        item: meaning,
        provider,
      })),
    )

    const forms = await store.listForms(code)
    await writeEntries(
      join(folder, code, 'forms'),
      forms.map(({ base, spelling, provider }) => ({ word: base, item: spelling, provider })),
    )
  }
}

/** Save the words of all files that `writeWordFiles` wrote. */
export async function readWordFiles(folder: string, store: WordStore): Promise<void> {
  const entries = await readdir(folder, { withFileTypes: true })
  const languages = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)

  for (const language of languages.toSorted()) {
    const links = await readEntries(join(folder, language, 'words'))
    await store.saveLinks(
      links.map(({ word, item, provider }) => ({
        language,
        spelling: word,
        meaning: item,
        provider,
      })),
    )

    const forms = await readEntries(join(folder, language, 'forms'))
    await store.saveForms(
      forms.map(({ word, item, provider }) => ({
        language,
        base: word,
        spelling: item,
        provider,
      })),
    )
  }
}

/** Write one file for each provider, with one line for each word. */
async function writeEntries(folder: string, entries: Entry[]): Promise<void> {
  await mkdir(folder, { recursive: true })

  for (const [provider, items] of Map.groupBy(entries, (entry) => entry.provider)) {
    const lines = [...Map.groupBy(items, (entry) => entry.word)].map(
      ([word, group]) => `${[word, ...group.map(({ item }) => item)].join('\t')}\n`,
    )
    await writeFile(join(folder, `${provider}.tsv`), lines.join(''))
  }
}

async function readEntries(folder: string): Promise<Entry[]> {
  const files = (await readdir(folder)).filter((file) => file.endsWith('.tsv')).toSorted()

  const entries = await Promise.all(
    files.map(async (file) => {
      const provider = file.replace('.tsv', '')
      const text = await readFile(join(folder, file), 'utf8')
      return text.split('\n').flatMap((line) => {
        const [word = '', ...items] = line.split('\t')
        return items.map((item) => ({ word, item, provider }))
      })
    }),
  )
  return entries.flat()
}
