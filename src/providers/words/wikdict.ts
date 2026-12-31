import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import Database from 'better-sqlite3'
import * as v from 'valibot'

import type { WordLink, WordProvider } from '#src/core/contracts/word-provider.ts'

/** The fields that are used from a row. */
const Translation = v.object({
  lexentry: v.nullable(v.string()),
  sense: v.nullable(v.string()),
  written_rep: v.string(),
  trans_list: v.string(),
})

/** WikDict, which has a dictionary made from Wiktionary for each pair of languages. */
export class WikDict implements WordProvider {
  readonly name = 'wikdict'
  readonly languages =
    'bg ca cs da de el en es et fi fr ga id it ja ku la lt mg nl no pl pt ru sv tr zh'.split(
      ' ',
    )

  /**
   * Read the two dictionaries between a language and English. Other languages connect through
   * the meanings of the English words, so English itself adds nothing.
   */
  async *readLinks(language: string): AsyncIterable<WordLink> {
    if (language === 'en') {
      return
    }
    yield* this.readDictionary(language, 'en')
    yield* this.readDictionary('en', language)
  }

  private async *readDictionary(from: string, to: string): AsyncIterable<WordLink> {
    const folder = await mkdtemp(join(tmpdir(), 'wikdict-'))
    try {
      const file = join(folder, 'dictionary.sqlite3')
      await this.download(`${from}-${to}`, file)

      for (const row of this.readRows(file)) {
        yield* this.toLinks(row, { from, to })
      }
    } finally {
      await rm(folder, { recursive: true })
    }
  }

  private async download(pair: string, file: string): Promise<void> {
    const response = await fetch(
      `https://download.wikdict.com/dictionaries/sqlite/2/${pair}.sqlite3`,
    )
    if (!response.ok) {
      throw new Error(`WikDict answered with status ${response.status} for "${pair}"`)
    }
    await writeFile(file, new Uint8Array(await response.arrayBuffer()))
  }

  private readRows(file: string): v.InferOutput<typeof Translation>[] {
    const dictionary = new Database(file, { readonly: true })
    const rows = dictionary
      .prepare(
        `SELECT lexentry, sense, written_rep, trans_list FROM translation
         WHERE is_good = 1 AND written_rep IS NOT NULL AND trans_list IS NOT NULL`,
      )
      .all()
    dictionary.close()

    const translations = v.safeParse(v.array(Translation), rows)
    if (!translations.success) {
      throw new Error(`WikDict changed shape: ${v.summarize(translations.issues)}`)
    }
    return translations.output
  }

  private *toLinks(
    row: v.InferOutput<typeof Translation>,
    pair: { from: string; to: string },
  ): Iterable<WordLink> {
    // A row without a description could be any meaning of the word, so it shares none.
    const meaning = row.sense
      ? `${row.lexentry}|${row.sense}`
      : `${pair.from}-${pair.to}|${row.lexentry}|${row.written_rep}|${row.trans_list}`

    yield { meaning, language: pair.from, spelling: row.written_rep }
    for (const spelling of row.trans_list.split(' | ')) {
      yield { meaning, language: pair.to, spelling }
    }
  }
}
