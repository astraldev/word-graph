import { difference, uniq } from 'es-toolkit'

import type { StoredLink } from '#src/core/contracts/word-provider.ts'
import type { Word } from '#src/core/contracts/word-writer.ts'

import { hashText } from './hash-text.ts'
import { NumberLists } from './number-lists.ts'

/** The entries of all dictionaries, and the words that each one says mean the same. Both are numbers. */
export class DictionaryEntries {
  readonly words: Word[] = []
  readonly providers: string[] = []
  readonly languages: string[] = []
  /** The numbers of the words of the current language, by spelling. */
  private readonly wordNumbers = new Map<string, number>()
  /** The number of each entry, by the hash of its provider and meaning. */
  private readonly entryNumbers = new Map<number, number>()
  private readonly providerBits: number[] = []
  private pairs: { lists: number[]; values: number[] } = { lists: [], values: [] }

  /** Add links of one language. All links of a language have to come before those of the next. */
  add(links: StoredLink[]): void {
    this.providers.push(
      ...difference(uniq(links.map((link) => link.provider)), this.providers),
    )
    const [language] = difference(uniq(links.map((link) => link.language)), this.languages)
    if (language !== undefined) {
      this.languages.push(language)
      this.wordNumbers.clear()
    }

    for (const link of links) {
      this.pairs.lists.push(this.numberEntry(link))
      this.pairs.values.push(this.numberWord(link))
    }
  }

  /**
   * The words of each entry. Call it once, after the last `add`: it lets go of everything that only
   * numbering needed, which is most of the memory.
   */
  takeWords(): NumberLists {
    const words = new NumberLists(this.entryNumbers.size, this.pairs)
    this.entryNumbers.clear()
    this.wordNumbers.clear()
    this.pairs = { lists: [], values: [] }
    return words
  }

  /** The provider of an entry, as the bit it has in an edge. */
  readProvider(entry: number): number {
    return this.providerBits[entry]!
  }

  private numberWord({ language, spelling }: StoredLink): number {
    const known = this.wordNumbers.get(spelling)
    if (known !== undefined) {
      return known
    }

    const number = this.words.length
    // Text cut out of a file keeps the whole line in memory, and a copy does not.
    const copy = Buffer.from(spelling).toString()
    this.wordNumbers.set(copy, number)
    this.words.push({ language, spelling: copy })
    return number
  }

  private numberEntry({ provider, meaning }: StoredLink): number {
    const key = hashText(`${provider} ${meaning}`)
    const number = this.entryNumbers.get(key) ?? this.entryNumbers.size
    if (number === this.entryNumbers.size) {
      this.entryNumbers.set(key, number)
      this.providerBits.push(1 << this.providers.indexOf(provider))
    }
    return number
  }
}
