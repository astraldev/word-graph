import * as v from 'valibot'

import { graph, languages } from '#server/word-graph.ts'
import { WordsQuery } from '#server/words-query.ts'

interface Page {
  status: number
  title: string
  /** What the form shows. */
  asked: { word: string; from: string; to: string }
  languages: { code: string; name: string | undefined }[]
  /** Words to look up next, best first. On the empty page, these are examples. */
  words: { word: string; path: string }[]
  message?: string
}

const languageNames = new Intl.DisplayNames('en', { type: 'language' })
const examples = [
  { word: 'voler', from: 'fr', to: 'en' },
  { word: 'كتاب', from: 'ar', to: 'es' },
  { word: 'corazón', from: 'es', to: 'en' },
  { word: 'movie', from: 'en', to: 'en' },
]

/** Decide what the page shows for a request. `index.html` calls it. */
export async function describePage(request: Request): Promise<Page> {
  const { pathname, searchParams } = new URL(request.url)
  const query = Object.fromEntries(searchParams)
  const page: Page = {
    status: 200,
    title: 'word-graph',
    asked: { word: '', from: 'en', to: languages.at(-1)?.code ?? '', ...query },
    languages: languages.map(({ code }) => ({ code, name: languageNames.of(code) })),
    words: [],
  }

  if (pathname !== '/') {
    return { ...page, status: 404, message: 'There is no page here' }
  }
  if (searchParams.size === 0) {
    return { ...page, words: examples.map((example) => toLink(example)) }
  }

  const question = v.safeParse(WordsQuery, query)
  if (!question.success) {
    return { ...page, status: 400, message: question.issues[0].message }
  }

  const { word, from, to } = question.output
  const language = languageNames.of(to)
  const { words } = await graph.find(question.output)
  return {
    ...page,
    title: `${word} in ${language}`,
    // Each answer leads back to the language of the question.
    words: words.map((answer) => toLink({ word: answer, from: to, to: from })),
    message: words.length === 0 ? `No ${language} word for “${word}”` : undefined,
  }
}

function toLink(query: { word: string; from: string; to: string }): Page['words'][number] {
  return { word: query.word, path: `/?${new URLSearchParams(query)}` }
}
