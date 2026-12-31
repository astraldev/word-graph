import { addVotes, rankWords, readConfidence } from './ranking.ts'
import type { RankedWord, Vote } from './ranking.ts'
import { normalizeSpelling, toPlain } from './spelling.ts'
import type { Language, SharedMeaning, WordStore } from './word-store.ts'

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

interface Answer {
  words: RankedWord[]
  confidence: number
  /** What the words came from. */
  shared: SharedMeaning[]
}

/** Words of all languages, connected by the meanings they share. */
export class WordGraph {
  private readonly store: WordStore
  /** Finding out that two languages share nothing goes through all of their words. */
  private readonly connections = new Map<string, Promise<boolean>>()

  constructor(store: WordStore) {
    this.store = store
  }

  listLanguages(): Promise<Language[]> {
    return this.store.listLanguages()
  }

  /** Find words of another language, or of the same one, that mean the same. */
  async find(query: WordQuery): Promise<FoundWords> {
    const { ids, match } = await this.findIds(query)
    const { words, confidence, shared } = await this.findAnswer(ids, query)

    return {
      words: words.map((word) => word.spelling),
      match,
      confidence: Math.round(confidence * 100) / 100,
      sources: [...new Set(shared.map((item) => item.provider))].toSorted(),
    }
  }

  /**
   * Find the words of a text that translate a word, as the text writes them. They can be forms, such
   * as `sings` for `chante`.
   */
  async findInText(query: WordQuery, text: string): Promise<string[]> {
    const { words } = await this.find(query)
    const answers = new Set(words.map(toPlain))
    const textWords = [...new Set(normalizeSpelling(text).match(WORDS) ?? [])]

    const translates = await Promise.all(
      textWords.map(async (word) => {
        const bases = await this.store.listBases(query.to, word)
        return [word, ...bases].some((spelling) => answers.has(toPlain(spelling)))
      }),
    )
    return textWords.filter((_, index) => translates[index])
  }

  /** Follow the shared meanings. Other languages are asked only when that leaves doubt. */
  private async findAnswer(ids: number[], query: WordQuery): Promise<Answer> {
    const shared = await this.store.listSharedMeanings(ids, query.to)
    if (shared.length === 0 && !(await this.areConnected(query))) {
      return this.findThroughClosest(ids, query)
    }

    const direct = rankWords(shared)
    // More votes above this limit changed no answer for the better.
    const words =
      readConfidence(direct) < 0.75
        ? addVotes(direct, await this.collectVotes(ids, query))
        : direct
    return { words, confidence: readConfidence(words), shared }
  }

  /**
   * Two languages from different providers share no meaning at all. The closest words of any
   * language then stand in for the word. More than a few would bring in other meanings.
   */
  private async findThroughClosest(ids: number[], query: WordQuery): Promise<Answer> {
    const closest = rankWords(await this.store.listSharedMeanings(ids)).slice(0, 3)
    const shared = await this.store.listSharedMeanings(
      closest.map((word) => word.id),
      query.to,
    )
    const words = rankWords(shared)
    // Both steps have to be right.
    return { words, confidence: readConfidence(closest) * readConfidence(words), shared }
  }

  /** Ask the closest words of the languages that are not in the question. */
  private async collectVotes(ids: number[], query: WordQuery): Promise<Vote[]> {
    const voters = rankWords(await this.store.listSharedMeanings(ids))
      .filter((word) => word.language !== query.from && word.language !== query.to)
      .slice(0, 5)

    return Promise.all(
      voters.map(async (voter) => ({
        voter,
        choices: rankWords(await this.store.listSharedMeanings([voter.id], query.to)),
      })),
    )
  }

  private areConnected(query: WordQuery): Promise<boolean> {
    const pair = [query.from, query.to].toSorted().join('-')
    const known = this.connections.get(pair)
    if (known) {
      return known
    }

    const connected = this.store.areConnected(query.from, query.to)
    this.connections.set(pair, connected)
    // A failed check is not an answer, so the next lookup asks again.
    connected.catch(() => this.connections.delete(pair))
    return connected
  }

  private async findIds(
    query: WordQuery,
  ): Promise<{ ids: number[]; match: FoundWords['match'] }> {
    const { from } = query
    const spelling = normalizeSpelling(query.word)
    const words = await this.store.findWords(from, spelling)
    if (words.length > 0) {
      return { ids: words, match: 'exact' }
    }

    // Only for a word that is not listed itself. Always adding the base words made base words worse.
    const bases = await this.store.findBaseWords(from, spelling)
    if (bases.length > 0) {
      return { ids: bases, match: 'form' }
    }

    const plain = toPlain(query.word)
    const plainWords = await this.store.findPlainWords(from, plain)
    const ids =
      plainWords.length > 0 ? plainWords : await this.store.findPlainBaseWords(from, plain)
    return { ids, match: ids.length > 0 ? 'plain' : null }
  }
}
