import type { WordForm } from './form-provider.ts'

export interface Word {
  language: string
  spelling: string
}

/** Leads from one word to another that means the same. */
export interface Edge {
  /** Position of the other word in `words`. */
  to: number
  score: number
  /** Which of `providers` link the two words, one bit for each. */
  providers: number
}

/** All words, and which of them mean the same. */
export interface LinkedWords {
  words: readonly Word[]
  languages: readonly string[]
  /** Names of the providers the links came from. */
  providers: readonly string[]
  /** Link a word to all languages. The result has a list for each of `languages`, best first. */
  linkWord: (word: number) => Edge[][]
}

/** Fills a new storage, which a `WordStore` then reads. */
export interface WordWriter {
  saveWords: (linked: LinkedWords) => void
  /** Save the forms of a language, after its words. */
  saveForms: (language: string, forms: WordForm[]) => void
  close: () => void
}
