export interface Language {
  /** ISO 639-1 language code. */
  code: string
  /** Number of characters in its longest word. */
  longestWord: number
}

/** A word that means the same as the one that was looked up. */
export interface Translation {
  wordId: number
  spelling: string
  /** How much supports it. Only a comparison with other scores says something. */
  score: number
  /** Names of the providers that link the two words. */
  providers: string[]
}

/** Reads the words and the links between them. */
export interface WordStore {
  listLanguages: () => Promise<Language[]>
  /** Find the ids of the words written exactly like this. */
  findWords: (language: string, spelling: string) => Promise<number[]>
  /** Find the ids of the words with this plain form, as `toPlain` makes it. */
  findPlainWords: (language: string, plain: string) => Promise<number[]>
  /** Find the ids of the base words that have a form written exactly like this. */
  findBaseWords: (language: string, form: string) => Promise<number[]>
  /** Find the ids of the base words that have a form with this plain form. */
  findPlainBaseWords: (language: string, plain: string) => Promise<number[]>
  /** List the base words of a form as text. Accents and capitals do not matter. */
  listBases: (language: string, form: string) => Promise<string[]>
  /** List what a word means in a language, best first. */
  listTranslations: (wordId: number, language: string) => Promise<Translation[]>
}
