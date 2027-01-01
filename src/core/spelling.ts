/** Arabic and Hebrew vowel marks, and the tatweel that stretches a word. Most texts omit them. */
const OPTIONAL_MARKS = /\u0640|(?<=[\p{sc=Arabic}\p{sc=Hebrew}])\p{Mn}+/gu
/** Marks on letters of scripts that stay readable without them. In Thai or Hindi they are vowels. */
const LETTER_MARKS =
  /(?<=[\p{sc=Latin}\p{sc=Greek}\p{sc=Cyrillic}\p{sc=Arabic}\p{sc=Hebrew}])\p{Mn}+/gu
/**
 * Short words that a language writes joined to the next one, such as `و` (and) and `ال` (the) in
 * `والكتاب`. Dictionaries list the word without them.
 */
const JOINED_PREFIXES: Record<string, string[]> = {
  ar: ['وال', 'بال', 'فال', 'كال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل', 'ك'],
}
/** Letters that must stay after a prefix, so that a short word is not read as a prefix. */
const SHORTEST_REST = 2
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

/**
 * List the words that a written word can be made of: its parts between hyphens, as in `dit-il`, and
 * the word without the short words that its language joins to it.
 */
export function listParts(language: string, word: string): string[] {
  const pieces = word.includes('-') ? word.split('-').filter(Boolean) : []
  return [...new Set([...pieces, ...listWithoutPrefixes(language, word)])]
}

function listWithoutPrefixes(language: string, word: string): string[] {
  const prefixes = JOINED_PREFIXES[language] ?? []
  const rests = prefixes
    .filter(
      (prefix) => word.startsWith(prefix) && word.length - prefix.length >= SHORTEST_REST,
    )
    .map((prefix) => word.slice(prefix.length))
  return [...new Set(rests.flatMap((rest) => [rest, ...listWithoutPrefixes(language, rest)]))]
}
