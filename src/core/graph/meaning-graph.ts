import { countBy, orderBy, round, sumBy, uniq } from 'es-toolkit'

import type { StoredLink } from '#src/core/contracts/word-provider.ts'
import type { Edge, LinkedWords, Word } from '#src/core/contracts/word-writer.ts'

import { readConfidence } from './confidence.ts'
import { DictionaryEntries } from './dictionary-entries.ts'
import { hashText } from './hash-text.ts'
import { NumberLists } from './number-lists.ts'

/**
 * Links words to words through the meanings they share.
 *
 * Words and meanings are the rows and columns of a table. Multiplied by its own mirror image, it gives
 * all links between words. A second multiplication lets the other languages say which links are right.
 */
export class MeaningGraph implements LinkedWords {
  readonly words: readonly Word[]
  readonly providers: readonly string[]
  readonly languages: readonly string[]
  /** Pairs of languages, such as `ar es`, that share a meaning. */
  private readonly connected = new Set<string>()
  /** The words of each meaning, and the meanings of each word. */
  private readonly wordsOf: NumberLists
  private readonly meaningsOf: NumberLists
  /** How many entries say that the words of a meaning belong together, and which providers. */
  private readonly entryCounts: number[] = []
  private readonly providersOf: number[] = []

  private constructor(entries: DictionaryEntries) {
    this.words = entries.words
    this.providers = entries.providers
    this.languages = entries.languages

    const pairs = this.joinEntries(entries)
    this.wordsOf = new NumberLists(this.entryCounts.length, {
      lists: pairs.meanings,
      values: pairs.words,
    })
    this.meaningsOf = new NumberLists(this.words.length, {
      lists: pairs.words,
      values: pairs.meanings,
    })
  }

  /**
   * Link the words of all batches. A batch has words of one language, and the batches of a language follow
   * each other. None of them stays in memory.
   */
  static async create(batches: AsyncIterable<StoredLink[]>): Promise<MeaningGraph> {
    const entries = new DictionaryEntries()
    for await (const links of batches) {
      entries.add(links)
    }
    return new MeaningGraph(entries)
  }

  /** List the words of a language that mean the same as a word, best first. */
  listEdges(word: number, language: string): Edge[] {
    const own = this.words[word]?.language
    const direct = this.follow([word], language)
    if (direct.length === 0 && this.connected.has(`${own} ${language}`)) {
      return []
    }

    const closest = this.follow([word])
    if (direct.length === 0) {
      return this.goThrough(closest.slice(0, 3), { word, language })
    }
    const voters = closest.filter((edge) => {
      const voter = this.words[edge.to]?.language
      return voter !== language && voter !== own
    })
    return this.addVotes(direct, { voters: voters.slice(0, 5), language })
  }

  /** Join entries that have exactly the same words into one meaning. */
  private joinEntries(entries: DictionaryEntries): { meanings: number[]; words: number[] } {
    const wordsOfEntry = entries.listWords()
    const meanings = new Map<number, number>()
    const pairs = { meanings: [] as number[], words: [] as number[] }

    for (let entry = 0; entry < wordsOfEntry.count; entry += 1) {
      const words = uniq([...wordsOfEntry.read(entry)]).toSorted((a, b) => a - b)
      if (words.length === 1) {
        continue
      }

      const key = hashText(words.join())
      const meaning = meanings.get(key) ?? meanings.size
      if (meaning === meanings.size) {
        meanings.set(key, meaning)
        this.entryCounts.push(0)
        this.providersOf.push(0)
        for (const word of words) {
          pairs.meanings.push(meaning)
          pairs.words.push(word)
        }
        this.connectLanguages(words)
      }
      this.entryCounts[meaning]! += 1
      this.providersOf[meaning]! |= entries.readProvider(entry)
    }
    return pairs
  }

  private connectLanguages(words: number[]): void {
    const counts = countBy(words, (word) => this.words[word]?.language ?? '')
    for (const [from, count] of Object.entries(counts)) {
      for (const to of Object.keys(counts)) {
        if (from !== to || count > 1) {
          this.connected.add(`${from} ${to}`)
        }
      }
    }
  }

  /**
   * Collect the words that share a meaning with any of these, in one language or in all. A word gains
   * from each shared meaning, and gains more from one that few other words have.
   */
  private follow(from: number[], language?: string): Edge[] {
    const edges = new Map<number, Edge>()

    for (const word of from) {
      for (const meaning of this.meaningsOf.read(word)) {
        const others = this.wordsOf
          .read(meaning)
          .filter(
            (other) =>
              !from.includes(other) &&
              (language === undefined || this.words[other]?.language === language),
          )
        for (const to of others) {
          const edge = edges.get(to) ?? { to, score: 0, providers: 0 }
          edge.score += this.entryCounts[meaning]! / Math.sqrt(others.length)
          edge.providers |= this.providersOf[meaning]!
          edges.set(to, edge)
        }
      }
    }
    return sortEdges([...edges.values()])
  }

  /** Raise the links that words of other languages also have. A voter counts by how close it is. */
  private addVotes(edges: Edge[], election: { voters: Edge[]; language: string }): Edge[] {
    const { voters, language } = election
    const closeness = sumBy(voters, (voter) => voter.score)
    const raises = new Map<number, number>()

    for (const voter of voters) {
      const choices = this.follow([voter.to], language)
      const best = choices[0]?.score ?? 1
      for (const choice of choices) {
        const raise = (voter.score / closeness) * (choice.score / best)
        raises.set(choice.to, (raises.get(choice.to) ?? 0) + raise)
      }
    }

    return sortEdges(
      // All voters together count as much as two shared meanings.
      edges.map((edge) => ({ ...edge, score: edge.score + 2 * (raises.get(edge.to) ?? 0) })),
    )
  }

  /**
   * Two languages from different providers share no meaning at all. The closest words of any language
   * then stand in for the word. More than a few would bring in other meanings.
   */
  private goThrough(closest: Edge[], goal: { word: number; language: string }): Edge[] {
    const edges = this.follow(
      closest.map((edge) => edge.to),
      goal.language,
    )
    // Both steps have to be right.
    const certainty = readConfidence(closest.map((edge) => edge.score))
    return edges
      .filter((edge) => edge.to !== goal.word)
      .map((edge) => ({ ...edge, score: edge.score * certainty }))
  }
}

/** Sort the best first. Equal ones keep the order of the words, so that every build is the same. */
function sortEdges(edges: Edge[]): Edge[] {
  const rounded = edges.map((edge) => ({ ...edge, score: round(edge.score, 3) }))
  return orderBy(rounded, ['score', 'to'], ['desc', 'asc'])
}
