import { difference, uniq } from 'es-toolkit'

import type { StoredLink } from '#src/core/contracts/word-provider.ts'
import type { Word } from '#src/core/contracts/word-writer.ts'

import { hashText } from './hash-text.ts'
import { NumberLists } from './number-lists.ts'

/**
 * Step 1: gives every word and every dictionary entry a number, in the order they come.
 *
 * Words are numbered language by language. In the example of `MeaningGraph`, English has 0 and 1, and French
 * starts at 2. So a number alone tells the language of its word, which later steps rely on.
 */
export class DictionaryEntries {
  /** A word's number is its place here, and the same goes for languages. */
  readonly words: Word[] = []
  readonly languages: string[] = []
  /** The number of the first word of each language. */
  readonly languageStarts: number[] = []
  /** The names of the providers. The place of a name is the bit that stands for it. */
  readonly providers: string[] = []

  /** One pair for each link: the entry, and a word that it has. */
  private pairs: { lists: number[]; values: number[] } = { lists: [], values: [] }
  private readonly providerBits: number[] = []
  /** Only the words of the current language, because no other language needs them. */
  private readonly wordNumbers = new Map<string, number>()
  /** By a hash, because the text of an entry can be a whole sentence. */
  private readonly entryNumbers = new Map<number, number>()

  /** Add links of one language. All links of a language have to come before those of the next. */
  add(links: StoredLink[]): void {
    this.providers.push(
      ...difference(uniq(links.map((link) => link.provider)), this.providers),
    )
    const [newLanguage] = difference(uniq(links.map((link) => link.language)), this.languages)
    if (newLanguage !== undefined) {
      this.languages.push(newLanguage)
      this.languageStarts.push(this.words.length)
      this.wordNumbers.clear()
    }

    for (const link of links) {
      this.pairs.lists.push(this.numberEntry(link))
      this.pairs.values.push(this.numberWord(link))
    }
  }

  /**
   * Hand over the words of each entry. Call it once, after the last `add`. It also empties what only the
   * numbering needed. That is most of the memory, and it would stay in use during the next step.
   */
  takeWords(): NumberLists {
    const words = new NumberLists(this.entryNumbers.size, this.pairs)
    this.entryNumbers.clear()
    this.wordNumbers.clear()
    this.pairs = { lists: [], values: [] }
    return words
  }

  /** The provider of an entry, as one bit of a number. Entries of several providers can then be joined. */
  readProviderBit(entry: number): number {
    return this.providerBits[entry]!
  }

  private numberWord({ language, spelling }: StoredLink): number {
    const known = this.wordNumbers.get(spelling)
    if (known !== undefined) {
      return known
    }

    const number = this.words.length
    // JavaScript keeps the whole line in memory for as long as a word cut out of it is used. A copy does not.
    const copy = Buffer.from(spelling).toString()
    this.wordNumbers.set(copy, number)
    this.words.push({ language, spelling: copy })
    return number
  }

  private numberEntry({ provider, meaning }: StoredLink): number {
    // Two providers can use the same name for different meanings.
    const key = hashText(`${provider} ${meaning}`)
    const known = this.entryNumbers.get(key)
    if (known !== undefined) {
      return known
    }

    const number = this.entryNumbers.size
    this.entryNumbers.set(key, number)
    this.providerBits.push(1 << this.providers.indexOf(provider))
    return number
  }
}
