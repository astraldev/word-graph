import { countBy, uniq } from 'es-toolkit'

import type { DictionaryEntries } from './dictionary-entries.ts'
import { hashText } from './hash-text.ts'
import { NumberLists } from './number-lists.ts'

/**
 * Step 2: joins entries that have exactly the same words into one meaning.
 *
 * About a quarter of all entries repeat another one. Joined, they are read once and still count for all of them. The
 * result can be read both ways: the words of a meaning, and the meanings of a word.
 */
export class JoinedMeanings {
  /** The words of each meaning, sorted by number, so the words of one language are next to each other. */
  readonly wordsOf: NumberLists
  readonly meaningsOf: NumberLists
  /** How many entries were joined into each meaning. */
  readonly entryCounts: number[] = []
  /** The providers of each meaning, one bit for each. */
  readonly providers: number[] = []

  private readonly languageOf: Uint8Array
  /** Pairs of languages, such as `0 2`, that have a word in the same meaning. */
  private readonly connected = new Set<string>()

  constructor(entries: DictionaryEntries) {
    this.languageOf = Uint8Array.from(entries.words, (word) =>
      entries.languages.indexOf(word.language),
    )

    const pairs = this.joinEntries(entries)
    this.wordsOf = new NumberLists(this.entryCounts.length, {
      lists: pairs.meanings,
      values: pairs.words,
    })
    this.meaningsOf = new NumberLists(entries.words.length, {
      lists: pairs.words,
      values: pairs.meanings,
    })
  }

  /** The language of a word, as its place in the list of languages. */
  readLanguage(word: number): number {
    return this.languageOf[word]!
  }

  /** Whether any word of one language shares a meaning with a word of the other. */
  areConnected(language: number, other: number): boolean {
    return this.connected.has(`${language} ${other}`)
  }

  private joinEntries(entries: DictionaryEntries): { meanings: number[]; words: number[] } {
    const wordsOfEntry = entries.takeWords()
    const numbers = new Map<number, number>()
    /** One pair for each word of each meaning. */
    const pairs = { meanings: [] as number[], words: [] as number[] }

    for (let entry = 0; entry < wordsOfEntry.count; entry += 1) {
      const words = uniq([...wordsOfEntry.read(entry)]).toSorted((a, b) => a - b)
      // A meaning with one word links it to nothing.
      if (words.length === 1) {
        continue
      }

      // Entries with the same words get the same key, because the words are sorted.
      const key = hashText(words.join())
      let meaning = numbers.get(key)
      if (meaning === undefined) {
        meaning = numbers.size
        numbers.set(key, meaning)
        this.entryCounts.push(0)
        this.providers.push(0)
        for (const word of words) {
          pairs.meanings.push(meaning)
          pairs.words.push(word)
        }
        this.connectLanguages(words)
      }

      this.entryCounts[meaning]! += 1
      this.providers[meaning]! |= entries.readProviderBit(entry)
    }
    return pairs
  }

  private connectLanguages(words: number[]): void {
    const counts = countBy(words, (word) => this.readLanguage(word))
    for (const [from, count] of Object.entries(counts)) {
      for (const to of Object.keys(counts)) {
        // A language is connected to itself only when the meaning has two of its words.
        if (from !== to || count > 1) {
          this.connected.add(`${from} ${to}`)
        }
      }
    }
  }
}
