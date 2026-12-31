import type { Edge } from '#src/core/contracts/word-writer.ts'

import type { JoinedMeanings } from './joined-meanings.ts'

/**
 * Step 3: adds up what words share.
 *
 * This runs millions of times in a build, so it is written for speed, unlike the rest. It uses plain loops,
 * because `filter` and `map` make a new list each time. And all calls add up in the same two arrays, because
 * new ones for each word would leave millions of them for the garbage collector.
 */
export class ScoreAdder {
  private readonly meanings: JoinedMeanings
  /** The first word of each language, and at the end the number of words. */
  private readonly languageStarts: number[]
  /** The score and the providers of each word so far. Zero for every word between two calls. */
  private readonly scores: Float64Array
  private readonly providers: Uint32Array

  constructor(meanings: JoinedMeanings, languageStarts: number[]) {
    const wordCount = meanings.meaningsOf.count
    this.meanings = meanings
    this.languageStarts = [...languageStarts, wordCount]
    this.scores = new Float64Array(wordCount)
    this.providers = new Uint32Array(wordCount)
  }

  /**
   * Find the words that share a meaning with any of these, in one language or in all, in no order. Their score
   * grows with every shared meaning, and grows more when few other words have that meaning.
   */
  addUp(from: number[], language?: number): Edge[] {
    const { meaningsOf } = this.meanings
    const start = language === undefined ? 0 : this.languageStarts[language]!
    const end =
      language === undefined ? this.scores.length : this.languageStarts[language + 1]!

    const found: number[] = []
    for (const word of from) {
      for (let index = meaningsOf.start(word); index < meaningsOf.end(word); index += 1) {
        this.addMeaning(meaningsOf.values[index]!, { from, start, end, found })
      }
    }
    return this.takeEdges(found)
  }

  /** Add one meaning to the score of its words between `start` and `end`, except the words in `from`. */
  private addMeaning(
    meaning: number,
    {
      from,
      start,
      end,
      found,
    }: { from: number[]; start: number; end: number; found: number[] },
  ): void {
    const { wordsOf, entryCounts, providers } = this.meanings
    const { values } = wordsOf

    // The words are sorted, so those of the language lie together. Everything outside is skipped at once.
    let first = wordsOf.start(meaning)
    let last = wordsOf.end(meaning)
    while (first < last && values[first]! < start) {
      first += 1
    }
    while (first < last && values[last - 1]! >= end) {
      last -= 1
    }

    // A word is no translation of itself, so it does not count as one of the words that share the meaning.
    let own = 0
    for (const word of from) {
      if (word >= start && word < end && values.subarray(first, last).includes(word)) {
        own += 1
      }
    }

    const gain = entryCounts[meaning]! / Math.sqrt(last - first - own)
    for (let index = first; index < last; index += 1) {
      const to = values[index]!
      if (own > 0 && from.includes(to)) {
        continue
      }
      // Remembering the words that were touched saves going through all of them afterwards.
      if (this.scores[to] === 0) {
        found.push(to)
      }
      this.scores[to]! += gain
      this.providers[to]! |= providers[meaning]!
    }
  }

  /** Turn the sums of these words into edges, and set the sums back to zero for the next call. */
  private takeEdges(found: number[]): Edge[] {
    return found.map((to) => {
      const edge = { to, score: this.scores[to]!, providers: this.providers[to]! }
      this.scores[to] = 0
      this.providers[to] = 0
      return edge
    })
  }
}
