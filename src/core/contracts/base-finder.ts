/** Finds the base word of a form, such as `libro` for `libros`. */
export interface BaseFinder {
  /** The most likely base word, or nothing when the word is not a known form. */
  findBase: (language: string, word: string) => Promise<string | undefined>
}
