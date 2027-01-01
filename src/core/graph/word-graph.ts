import { orderBy, round, uniq } from 'es-toolkit'

import type { BaseFinder } from '#src/core/contracts/base-finder.ts'
import type { Language, Translation, WordStore } from '#src/core/contracts/word-store.ts'
import { listWords, normalizeSpelling, toPlain } from '#src/core/spelling.ts'

import { readConfidence } from './confidence.ts'
import { FormBases } from './form-bases.ts'

/** What to look up. */
export interface WordQuery {
  word: string
  /** Language code of the word. */
  from: string
  /** Language code of the words to find. */
  to: string
}

export interface FoundWords {
  /** Words with the same meaning, best first. */
  words: string[]
  /** How the word was found: as written, as a form of its base word, or without accents and capitals. */
  match: 'exact' | 'form' | 'plain' | null
  /** How likely the first word is right, from 0 to 1. */
  confidence: number
  /** Names of the providers the words came from. */
  sources: string[]
}

/** Words of all languages, linked to the words that mean the same. */
export class WordGraph {
  private readonly store: WordStore
  private readonly bases: BaseFinder

  constructor(store: WordStore, bases: BaseFinder = new FormBases(store)) {
    this.store = store
    this.bases = bases
  }

  listLanguages(): Promise<Language[]> {
    return this.store.listLanguages()
  }

  /** Find words of another language, or of the same one, that mean the same. */
  async find(query: WordQuery): Promise<FoundWords> {
    const { translations, match } = await this.findTranslations(query)
    const confidence = readConfidence(translations.map((item) => item.score))

    return {
      words: translations.map((item) => item.spelling),
      match,
      confidence: round(confidence, 2),
      sources: uniq(translations.flatMap((item) => item.providers)).toSorted(),
    }
  }

  /**
   * Find the words of a text that translate a word, as the text writes them, best first. They can be
   * forms, such as `sings` for `chante`.
   */
  async findInText(query: WordQuery, text: string): Promise<string[]> {
    const { words } = await this.find(query)
    const answers = words.map(toPlain)
    const found = await Promise.all(
      listWords(text).map(async (word) => {
        const base = await this.bases.findBase(query.to, word)
        // The best answer that the word or its base word is, so that the text keeps their order.
        const places = [word, base].map((spelling) => answers.indexOf(toPlain(spelling ?? '')))
        return { word, place: Math.min(...places.filter((place) => place >= 0)) }
      }),
    )
    return orderBy(
      found.filter(({ place }) => place !== Infinity),
      ['place'],
      ['asc'],
    ).map(({ word }) => word)
  }

  /** List what the words mean. One spelling can stand for several words, and their scores add up. */
  private async listTranslations(ids: number[], language: string): Promise<Translation[]> {
    const lists = await Promise.all(ids.map((id) => this.store.listTranslations(id, language)))
    const [first = []] = lists
    if (lists.length <= 1) {
      return first
    }

    const joined = new Map<number, Translation>()
    for (const item of lists.flat()) {
      const known = joined.get(item.wordId)
      joined.set(item.wordId, {
        ...item,
        score: item.score + (known?.score ?? 0),
        providers: [...item.providers, ...(known?.providers ?? [])],
      })
    }
    const others = [...joined.values()].filter((item) => !ids.includes(item.wordId))
    return orderBy(others, ['score', 'wordId'], ['desc', 'asc'])
  }

  /**
   * Look for the word together with its base word, and then for both without accents and capitals. An
   * entry of its own does not hide the base word: `corazones` can have an entry in one dictionary only,
   * and `corazón` in more.
   */
  private async findTranslations(
    query: WordQuery,
  ): Promise<{ translations: Translation[]; match: FoundWords['match'] }> {
    const { from, to } = query
    const spelling = normalizeSpelling(query.word)
    const base = await this.bases.findBase(from, spelling)
    const steps = [
      { match: 'exact', find: (word: string) => this.store.findWords(from, word) },
      {
        match: 'plain',
        find: (word: string) => this.store.findPlainWords(from, toPlain(word)),
      },
    ] as const

    let firstMatch: FoundWords['match'] = null
    for (const step of steps) {
      const own = await step.find(spelling)
      const ofBase = base ? await step.find(base) : []
      const ownTranslations = await this.listTranslations(own, to)
      const translations =
        ofBase.length > 0
          ? await this.listTranslations(uniq([...own, ...ofBase]), to)
          : ownTranslations
      // The word is a form when only its base word has answers.
      const match =
        step.match === 'exact' && ownTranslations.length === 0 ? 'form' : step.match
      if (translations.length > 0) {
        return { translations, match }
      }
      if (own.length + ofBase.length > 0) {
        firstMatch ??= match
      }
    }
    return { translations: [], match: firstMatch }
  }
}
