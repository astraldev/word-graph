import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { uniq } from 'es-toolkit'

import type { StoredForm } from '#src/core/contracts/form-provider.ts'
import type { StoredLink } from '#src/core/contracts/word-provider.ts'

export interface LanguageWords {
  links: StoredLink[]
  forms: StoredForm[]
}

/** A word, and one of its meanings or forms. */
interface Entry {
  word: string
  item: string
  provider: string
}

/**
 * All words as text, such as `ar/words/wordnet.tsv` and `ar/forms/unimorph.tsv`. A line has a word and
 * then its meanings, or a base word and then its forms. Everything is sorted and listed once, so
 * equal words give equal files.
 */
export class WordFiles {
  private readonly folder: string

  constructor(folder: string) {
    this.folder = folder
  }

  async listLanguages(): Promise<string[]> {
    await mkdir(this.folder, { recursive: true })
    const entries = await readdir(this.folder, { withFileTypes: true })
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .toSorted()
  }

  /** Read the words of a language. One that has no files yet has no words. */
  async read(language: string): Promise<LanguageWords> {
    const links = await readEntries(join(this.folder, language, 'words'))
    const forms = await readEntries(join(this.folder, language, 'forms'))
    return {
      links: links.map(({ word, item, provider }) => ({
        language,
        spelling: word,
        meaning: item,
        provider,
      })),
      forms: forms.map(({ word, item, provider }) => ({
        base: word,
        spelling: item,
        provider,
      })),
    }
  }

  /** Replace the words of a language. */
  async save(language: string, words: LanguageWords): Promise<void> {
    await writeEntries(
      join(this.folder, language, 'words'),
      words.links.map(({ spelling, meaning, provider }) => ({
        word: spelling,
        item: meaning,
        provider,
      })),
    )
    await writeEntries(
      join(this.folder, language, 'forms'),
      words.forms.map(({ base, spelling, provider }) => ({
        word: base,
        item: spelling,
        provider,
      })),
    )
  }
}

/** Write one file for each provider, with one line for each word. */
async function writeEntries(folder: string, entries: Entry[]): Promise<void> {
  await mkdir(folder, { recursive: true })

  for (const [provider, items] of Map.groupBy(entries, (entry) => entry.provider)) {
    const lines = [...Map.groupBy(items, (entry) => entry.word)].map(([word, group]) =>
      [word, ...uniq(group.map(({ item }) => item)).toSorted()].join('\t'),
    )
    await writeFile(join(folder, `${provider}.tsv`), `${lines.toSorted().join('\n')}\n`)
  }
}

async function readEntries(folder: string): Promise<Entry[]> {
  await mkdir(folder, { recursive: true })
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
