import * as v from 'valibot'

import type { Language } from '#src/core/contracts/word-store.ts'
import type { WordQuery } from '#src/core/graph/word-graph.ts'
import { isSingleWord, normalizeSpelling } from '#src/core/spelling.ts'

/** Describe the parameters of a lookup. A word can be as long as the longest of its language. */
export function createWordsQuery(languages: Language[]): v.GenericSchema<unknown, WordQuery> {
  const codes = languages.map((language) => language.code)
  const longestWords = new Map(
    languages.map((language) => [language.code, language.longestWord]),
  )
  const language = v.picklist(codes, `Use one of: ${codes.join(', ')}`)

  return v.pipe(
    v.strictObject(
      {
        word: v.pipe(
          v.string('Send one word'),
          v.transform(normalizeSpelling),
          v.check(isSingleWord, 'Send one word, without spaces'),
        ),
        from: language,
        to: language,
      },
      (issue) => (issue.expected === 'never' ? 'Unknown parameter' : 'Required'),
    ),
    v.forward(
      v.check(
        (query) => [...query.word].length <= (longestWords.get(query.from) ?? 0),
        (issue) => `Send at most ${longestWords.get(issue.input.from)} characters`,
      ),
      ['word'],
    ),
  )
}
