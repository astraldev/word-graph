import { orderBy, round, uniq, uniqBy } from 'es-toolkit'

import type { Language, Translation, WordStore } from '#src/core/contracts/word-store.ts'
import { listWithoutPrefixes, normalizeSpelling, toPlain } from '#src/core/spelling.ts'

import { readConfidence } from './confidence.ts'

/** The words of a text, with the hyphens and apostrophes inside them. */
const WORDS = /\p{L}[\p{L}\p{M}]*(?:['-][\p{L}\p{M}]+)*/gu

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

  constructor(store: WordStore) {
    this.store = store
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
   * Find the words of a text that translate a word, as the text writes them. They can be forms, such
   * as `sings` for `chante`.
   */
  async findInText(query: WordQuery, text: string): Promise<string[]> {
    const { words } = await this.find(query)
    const answers = new Set(words.map(toPlain))
    const textWords = uniq(normalizeSpelling(text).match(WORDS) ?? [])

    const translates = await Promise.all(
      textWords.map(async (word) => {
        const spellings = [word, ...listWithoutPrefixes(query.to, word)]
        const bases = await Promise.all(
          spellings.map((spelling) => this.store.listBases(query.to, spelling)),
        )
        return [...spellings, ...bases.flat()].some((spelling) =>
          answers.has(toPlain(spelling)),
        )
      }),
    )
    return textWords.filter((_, index) => translates[index])
  }

  private async findEach(
    spellings: string[],
    find: (spelling: string) => Promise<number[]>,
  ): Promise<number[]> {
    return uniq((await Promise.all(spellings.map(find))).flat())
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
   * Look for the word and its base word together, and then for both without accents and capitals. An
   * entry of its own does not hide the base word: `chaussures` is listed as spikes, and its base word
   * as shoe. A word without a translation does not end the search: `corazones` can be listed for one
   * language only, and its base word for more.
   */
  private async findTranslations(
    query: WordQuery,
  ): Promise<{ translations: Translation[]; match: FoundWords['match'] }> {
    const { from, to } = query
    const spelling = normalizeSpelling(query.word)
    const plain = toPlain(query.word)
    const rests = listWithoutPrefixes(from, spelling)
    const steps = [
      {
        words: () => this.store.findWords(from, spelling),
        bases: () => this.store.findBaseWords(from, spelling),
        match: 'exact',
        baseMatch: 'form',
      },
      {
        words: () => this.store.findPlainWords(from, plain),
        bases: () => this.store.findPlainBaseWords(from, plain),
        match: 'plain',
        baseMatch: 'plain',
      },
      {
        words: () => this.findEach(rests, (rest) => this.store.findWords(from, rest)),
        bases: () => this.findEach(rests, (rest) => this.store.findBaseWords(from, rest)),
        match: 'form',
        baseMatch: 'form',
      },
    ] as const

    let firstMatch: FoundWords['match'] = null
    for (const step of steps) {
      const [words, bases] = await Promise.all([step.words(), step.bases()])
      const [own, ofBases] = await Promise.all([
        this.listTranslations(words, to),
        this.listTranslations(bases, to),
      ])
      const translations = uniqBy([...own, ...ofBases], (item) => item.wordId)
      if (translations.length > 0) {
        return { translations, match: own.length > 0 ? step.match : step.baseMatch }
      }
      if (words.length > 0 || bases.length > 0) {
        firstMatch ??= words.length > 0 ? step.match : step.baseMatch
      }
    }
    return { translations: [], match: firstMatch }
  }
}
