import type { WordLink, WordProvider } from '#src/core/contracts/word-provider.ts'

/** The file of each language, in the folder of the project that made it. */
const FILES: Record<string, string> = {
  ar: 'arb/wn-data-arb',
  bg: 'bul/wn-data-bul',
  ca: 'mcr/wn-data-cat',
  da: 'dan/wn-data-dan',
  el: 'ell/wn-data-ell',
  en: 'eng/wn-data-eng',
  es: 'mcr/wn-data-spa',
  eu: 'mcr/wn-data-eus',
  fa: 'fas/wn-data-fas',
  fi: 'fin/wn-data-fin',
  fr: 'fra/wn-data-fra',
  gl: 'mcr/wn-data-glg',
  he: 'heb/wn-data-heb',
  hr: 'hrv/wn-data-hrv',
  id: 'msa/wn-data-ind',
  is: 'isl/wn-data-isl',
  it: 'ita/wn-data-ita',
  ja: 'jpn/wn-data-jpn',
  lt: 'slk/wn-data-lit',
  ms: 'msa/wn-data-zsm',
  nl: 'nld/wn-data-nld',
  nn: 'nor/wn-data-nno',
  no: 'nor/wn-data-nob',
  pl: 'pol/wn-data-pol',
  pt: 'por/wn-data-por',
  ro: 'ron/wn-data-ron',
  sk: 'slk/wn-data-slk',
  sl: 'slv/wn-data-slv',
  sq: 'als/wn-data-als',
  sv: 'swe/wn-data-swe',
  th: 'tha/wn-data-tha',
  zh: 'cow/wn-data-cmn',
}

/** A line such as `09213565-n	fra:lemma	rive`. English leaves out the language. */
const LEMMA_LINE = /^(\d{8}-\w)\t(?:\w+:)?lemma\t([^\t]+)/

/** Open Multilingual Wordnet, where all languages use the same numbers for meanings. */
export class Wordnet implements WordProvider {
  readonly name = 'wordnet'
  readonly languages = Object.keys(FILES)

  async *readLinks(language: string): AsyncIterable<WordLink> {
    const response = await fetch(
      `https://raw.githubusercontent.com/omwn/omw-data/f75be19ec590da12a7a5665e361690b5badb7a25/wns/${FILES[language]}.tab`,
    )
    if (!response.ok) {
      throw new Error(`Wordnet answered with status ${response.status} for "${language}"`)
    }

    let hasWords = false
    for (const line of (await response.text()).split('\n')) {
      const [, meaning, spelling] = LEMMA_LINE.exec(line) ?? []
      if (meaning && spelling) {
        hasWords = true
        yield { meaning, language, spelling }
      }
    }
    if (!hasWords) {
      throw new Error(`Wordnet changed the shape of its file for "${language}"`)
    }
  }
}
