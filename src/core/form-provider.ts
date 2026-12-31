/** Says that a word is a form of another, such as `libros` of `libro`. */
export interface WordForm {
  /** The word as it appears in a text. */
  spelling: string
  /** The word that a dictionary lists. */
  base: string
}

/** A form with the name of the first provider that listed it. */
export interface StoredForm extends WordForm {
  provider: string
}

/** An outside collection of word forms. */
export interface FormProvider {
  name: string
  /** ISO 639-1 codes of the languages it can add. */
  languages: readonly string[]
  /** Read the forms of a language. */
  readForms: (language: string) => AsyncIterable<WordForm>
}
