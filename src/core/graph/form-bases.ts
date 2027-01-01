import type { BaseFinder } from '#src/core/contracts/base-finder.ts'
import type { WordStore } from '#src/core/contracts/word-store.ts'

/** Base words from the lists of forms in the database. */
export class FormBases implements BaseFinder {
  private readonly store: WordStore

  constructor(store: WordStore) {
    this.store = store
  }

  async findBase(language: string, word: string): Promise<string | undefined> {
    const [base] = await this.store.listBases(language, word)
    return base === word ? undefined : base
  }
}
