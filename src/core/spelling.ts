/** Arabic and Hebrew vowel marks, and the tatweel that stretches a word. Most texts omit them. */
const OPTIONAL_MARKS = /\u0640|(?<=[\p{sc=Arabic}\p{sc=Hebrew}])\p{Mn}+/gu
/** Marks on letters of scripts that stay readable without them. In Thai or Hindi they are vowels. */
const LETTER_MARKS =
  /(?<=[\p{sc=Latin}\p{sc=Greek}\p{sc=Cyrillic}\p{sc=Arabic}\p{sc=Hebrew}])\p{Mn}+/gu
/** Letters, with the marks, hyphens and apostrophes that a word can contain. */
const SINGLE_WORD = /^\p{L}[\p{L}\p{M}'·\u200C-]*$/u

/** Write a word the way most texts do. */
export function normalizeSpelling(word: string): string {
  return word.normalize('NFC').replaceAll('\u2019', "'").replace(OPTIONAL_MARKS, '').trim()
}

/** Remove accents and capitals, so that `Corazon` and `corazón` become the same. */
export function toPlain(word: string): string {
  return normalizeSpelling(word)
    .normalize('NFD')
    .replace(LETTER_MARKS, '')
    .normalize('NFC')
    .toLowerCase()
}

export function isSingleWord(text: string): boolean {
  return SINGLE_WORD.test(text)
}
