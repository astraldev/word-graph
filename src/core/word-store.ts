import type { WordForm } from './form-provider.ts'
import type { WordLink } from './word-provider.ts'

/** A link that is ready to save. */
export interface StoredLink extends WordLink {
  /** Name of the provider it came from. */
  provider: string
}

/** A form that is ready to save. */
export interface StoredForm extends WordForm {
  /** ISO 639-1 language code of both words. */
  language: string
  /** Name of the provider it came from. */
  provider: string
}

export interface Language {
  /** ISO 639-1 language code. */
  code: string
  /** Number of characters in its longest word. */
  longestWord: number
}

/** A word, and one meaning it shares with the words that were looked up. */
export interface SharedMeaning {
  wordId: number
  spelling: string
  language: string
  meaningId: number
  provider: string
}

/** Keeps the words and the meanings that connect them. */
export interface WordStore {
  /** Save all of the links or none of them. A link that is already saved is skipped. */
  saveLinks: (links: StoredLink[]) => Promise<void>
  /**
   * Save all of the forms or none of them. One that is already saved, or without a
   * stored base word, is skipped.
   */
  saveForms: (forms: StoredForm[]) => Promise<void>
  /** List the links of a language, sorted by word. */
  listLinks: (language: string) => Promise<StoredLink[]>
  /** List the forms of a language, sorted by base word. */
  listForms: (language: string) => Promise<StoredForm[]>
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
  /** Whether any word of one language shares a meaning with a word of the other. */
  areConnected: (language: string, other: string) => Promise<boolean>
  /** List the other words that share a meaning with any of the words, in one language or in all. */
  listSharedMeanings: (wordIds: number[], language?: string) => Promise<SharedMeaning[]>
}
