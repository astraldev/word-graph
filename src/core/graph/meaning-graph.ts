import { round, sumBy } from 'es-toolkit'

import type { StoredLink } from '#src/core/contracts/word-provider.ts'
import type { Edge, LinkedWords, Word } from '#src/core/contracts/word-writer.ts'

import { readConfidence } from './confidence.ts'
import { DictionaryEntries } from './linking/dictionary-entries.ts'
import { JoinedMeanings } from './linking/joined-meanings.ts'
import { ScoreAdder } from './linking/score-adder.ts'

/**
 * Links every word to the words that mean the same, in four steps.
 *
 * Say that three entries of a dictionary have these words:
 *
 *     entry A: lively, animé      entry B: lively, busy, animé      entry C: lively, animé
 *
 * 1. `DictionaryEntries` gives every word and entry a number, because numbers take far less memory and
 *    compare faster than text: lively is 0, busy is 1, animé is 2.
 * 2. `JoinedMeanings` joins A and C, which have the same words, into one meaning that counts twice.
 * 3. `ScoreAdder` adds up what animé shares with each English word. Lively gets 2 from the first meaning,
 *    and both get 1 / √2 from the second, which two English words have.
 * 4. This class lets words of other languages vote on the result.
 *
 * ARCHITECTURE.md has the formulas of steps 3 and 4.
 */
export class MeaningGraph implements LinkedWords {
  readonly words: readonly Word[]
  readonly languages: readonly string[]
  readonly providers: readonly string[]
  private readonly meanings: JoinedMeanings
  private readonly adder: ScoreAdder

  private constructor(entries: DictionaryEntries) {
    this.words = entries.words
    this.languages = entries.languages
    this.providers = entries.providers
    this.meanings = new JoinedMeanings(entries)
    this.adder = new ScoreAdder(this.meanings, entries.languageStarts)
  }

  /**
   * Take the links of all dictionaries, a batch at a time, so that they are never in memory together. The
   * batches of one language have to follow each other.
   */
  static async create(batches: AsyncIterable<StoredLink[]>): Promise<MeaningGraph> {
    const entries = new DictionaryEntries()
    for await (const links of batches) {
      entries.add(links)
    }
    return new MeaningGraph(entries)
  }

  /** Link a word to all languages. The result has a list for each of `languages`, best first. */
  linkWord(word: number): Edge[][] {
    // Every language needs the closest words, so they are looked up once.
    const closest = sortEdges(this.adder.addUp([word]))
    return this.languages.map((_, language) => this.linkToLanguage(word, language, closest))
  }

  private linkToLanguage(word: number, language: number, closest: Edge[]): Edge[] {
    const own = this.meanings.readLanguage(word)
    const edges = sortEdges(this.adder.addUp([word], language))

    if (edges.length > 0) {
      const voters = closest.filter((edge) => {
        const voter = this.meanings.readLanguage(edge.to)
        return voter !== language && voter !== own
      })
      // Only the five closest, because the others share less and less with the word.
      return this.addVotes(edges, voters.slice(0, 5), language)
    }

    // The languages do share meanings, but this word has none of them. A guess would be wrong.
    if (this.meanings.areConnected(own, language)) {
      return []
    }
    return this.goThrough(closest.slice(0, 3), word, language)
  }

  /**
   * Let words of other languages say which links are right. The French `livre` is a book and a pound, but
   * the English `book` leads only to the Arabic words for a book, so those move up.
   */
  private addVotes(edges: Edge[], voters: Edge[], language: number): Edge[] {
    const closeness = sumBy(voters, (voter) => voter.score)
    const votes = new Map<number, number>()

    for (const voter of voters) {
      const choices = sortEdges(this.adder.addUp([voter.to], language))
      const favorite = choices[0]?.score ?? 1
      for (const choice of choices) {
        // A closer voter counts more, and its favorite gets the whole vote.
        const vote = (voter.score / closeness) * (choice.score / favorite)
        votes.set(choice.to, (votes.get(choice.to) ?? 0) + vote)
      }
    }

    for (const edge of edges) {
      // All voters together count as much as two meanings that no other word has.
      edge.score += 2 * (votes.get(edge.to) ?? 0)
    }
    return sortEdges(edges)
  }

  /**
   * Link a word to a language that its own shares no meaning with, because they come from different
   * sources. The closest words of any language stand in for it.
   */
  private goThrough(closest: Edge[], word: number, language: number): Edge[] {
    const standIns = closest.map((edge) => edge.to)
    const edges = sortEdges(this.adder.addUp(standIns, language))

    // The answer is only right if the stand-ins are too, so doubt about them lowers every score.
    const certainty = readConfidence(closest.map((edge) => edge.score))
    for (const edge of edges) {
      edge.score *= certainty
    }
    return edges.filter((edge) => edge.to !== word)
  }
}

/**
 * Sort the best first. Scores are rounded before, because sums of fractions differ in their last digits, and
 * equal scores then keep the order of the words. This way, every build gives the same database.
 */
function sortEdges(edges: Edge[]): Edge[] {
  for (const edge of edges) {
    edge.score = round(edge.score, 3)
  }
  // Sorting a copy would leave millions of lists behind for the garbage collector.
  // oxlint-disable-next-line no-array-sort
  return edges.sort((a, b) => b.score - a.score || a.to - b.to)
}
