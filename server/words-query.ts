import * as v from 'valibot'

import { languages } from '#server/word-graph.ts'
import { isSingleWord, normalizeSpelling } from '#src/core/spelling.ts'

const longestWords = new Map(languages.map(({ code, longestWord }) => [code, longestWord]))
const codes = [...longestWords.keys()]
const Language = v.picklist(codes, `Use one of: ${codes.join(', ')}`)

/** The parameters of a lookup. A word can be as long as the longest of its language. */
export const WordsQuery = v.pipe(
  v.strictObject(
    {
      word: v.pipe(
        v.string('Send one word'),
        v.transform(normalizeSpelling),
        v.check(isSingleWord, 'Send one word, without spaces'),
      ),
      from: Language,
      to: Language,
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
