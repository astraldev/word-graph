import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'

import type { WordLink, WordProvider } from '#src/core/contracts/word-provider.ts'
import { isSingleWord } from '#src/core/spelling.ts'

/**
 * The file of each language, named by its ISO 639-3 code. English is left out: its file has
 * 786 MB, and the other providers already cover it well.
 */
const FILES: Record<string, string> = {
  af: 'afr',
  am: 'amh',
  ar: 'arb',
  az: 'azj',
  be: 'bel',
  bg: 'bul',
  bn: 'ben',
  bs: 'bos',
  ca: 'cat',
  cs: 'ces',
  cy: 'cym',
  da: 'dan',
  de: 'deu',
  el: 'ell',
  eo: 'epo',
  es: 'spa',
  et: 'ekk',
  eu: 'eus',
  fa: 'pes',
  fi: 'fin',
  fr: 'fra',
  ga: 'gle',
  gl: 'glg',
  gu: 'guj',
  ha: 'hau',
  he: 'heb',
  hi: 'hin',
  hr: 'hrv',
  hu: 'hun',
  hy: 'hye',
  id: 'ind',
  ig: 'ibo',
  is: 'isl',
  it: 'ita',
  ja: 'jpn',
  ka: 'kat',
  kk: 'kaz',
  km: 'khm',
  kn: 'kan',
  ko: 'kor',
  ku: 'kmr',
  ky: 'kir',
  la: 'lat',
  lo: 'lao',
  lt: 'lit',
  lv: 'lvs',
  mg: 'plt',
  mk: 'mkd',
  ml: 'mal',
  mn: 'khk',
  mr: 'mar',
  ms: 'zsm',
  my: 'mya',
  ne: 'npi',
  nl: 'nld',
  nn: 'nno',
  no: 'nob',
  pa: 'pan',
  pl: 'pol',
  ps: 'pbt',
  pt: 'por',
  ro: 'ron',
  ru: 'rus',
  si: 'sin',
  sk: 'slk',
  sl: 'slv',
  so: 'som',
  sq: 'als',
  sr: 'srp',
  sv: 'swe',
  sw: 'swh',
  ta: 'tam',
  te: 'tel',
  tg: 'tgk',
  th: 'tha',
  tk: 'tuk',
  tl: 'tgl',
  tr: 'tur',
  uk: 'ukr',
  ur: 'urd',
  uz: 'uzn',
  vi: 'vie',
  xh: 'xho',
  yo: 'yor',
  zh: 'cmn',
  zu: 'zul',
}

/** The scripts of a language that writes with several, or with one that has another name in Unicode. */
const SCRIPTS: Record<string, string[]> = {
  Hans: ['Han'],
  Jpan: ['Han', 'Hiragana', 'Katakana'],
  Kore: ['Hangul', 'Han'],
}

const COLUMNS = 'id\tlangvar\ttxt\ttxt_degr\tmeaning\tlangvar_uid'

/** PanLex, which joins thousands of dictionaries by giving each of their entries a number. */
export class PanLex implements WordProvider {
  readonly name = 'panlex'
  readonly languages = Object.keys(FILES)

  /**
   * Read the meanings that a language shares with a stored one. Most entries come from a dictionary
   * between two languages, so the others would connect to nothing.
   */
  async *readLinks(language: string, stored: readonly string[]): AsyncIterable<WordLink> {
    const others = stored.filter((other) => this.languages.includes(other))
    if (others.length === 0) {
      return
    }

    const spellings = new Map<string, string[]>()
    for await (const { meaning, spelling } of this.readWords(language)) {
      const known = spellings.get(meaning)
      if (known) {
        known.push(spelling)
      } else {
        spellings.set(meaning, [spelling])
      }
    }

    const shared = new Set<string>()
    for (const other of others) {
      for await (const link of this.readWords(other)) {
        if (spellings.has(link.meaning)) {
          shared.add(link.meaning)
          yield link
        }
      }
    }

    for (const meaning of shared) {
      for (const spelling of spellings.get(meaning) ?? []) {
        yield { meaning, language, spelling }
      }
    }
  }

  /** Read the single words of a language, without those spelled in the letters of another. */
  private async *readWords(language: string): AsyncIterable<WordLink> {
    const response = await fetch(
      `https://huggingface.co/datasets/cointegrated/panlex-meanings/resolve/0422f0e60f39a5ed9306ee637555789fdc5b5837/data/${FILES[language]}.tsv`,
    )
    if (!response.ok || !response.body) {
      throw new Error(`PanLex answered with status ${response.status} for "${language}"`)
    }

    const ownLetters = this.createLetterPattern(language)
    let isHeader = true
    for await (const line of createInterface({ input: Readable.from(response.body) })) {
      if (isHeader) {
        if (line !== COLUMNS) {
          throw new Error(`PanLex changed the shape of its file for "${language}"`)
        }
        isHeader = false
        continue
      }

      const [, , spelling, , meaning] = line.split('\t')
      if (meaning && spelling && isSingleWord(spelling) && ownLetters.test(spelling)) {
        yield { meaning, language, spelling }
      }
    }
  }

  private createLetterPattern(language: string): RegExp {
    const script = new Intl.Locale(language).maximize().script ?? 'Latn'
    const names = SCRIPTS[script] ?? [script]
    return new RegExp(`[${names.map((name) => `\\p{sc=${name}}`).join('')}]`, 'u')
  }
}
