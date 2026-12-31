/** Says that a word has a meaning. Words that share a meaning translate each other. */
export interface WordLink {
  /** Identifies the meaning within its provider. */
  meaning: string
  /** ISO 639-1 language code of the word. */
  language: string
  /** The word as the provider writes it. */
  spelling: string
}

/** A link with the name of the provider it came from. */
export interface StoredLink extends WordLink {
  provider: string
}

/** An outside collection of words. */
export interface WordProvider {
  name: string
  /** ISO 639-1 codes of the languages it can add. */
  languages: readonly string[]
  /**
   * Read what connects a language to the others. This can include words of other languages.
   * `stored` has the codes of the languages that were added before, without this one.
   */
  readLinks: (language: string, stored: readonly string[]) => AsyncIterable<WordLink>
}
