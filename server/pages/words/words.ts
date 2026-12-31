import type { H3Event } from 'nitro/h3'
import { compileTemplate } from 'rendu'

import { formatPath, languageNames, renderPage } from '#server/pages/layout/layout.ts'
import type { WordQuery } from '#src/core/graph/word-graph.ts'

import wordsTemplate from './words.html' with { type: 'text' }

const renderWords = compileTemplate(wordsTemplate, { stream: false })

/** Show the words. Each one links to its own words in the language of the question. */
export async function renderWordsPage(
  event: H3Event,
  answer: { query: WordQuery; words: string[] },
): Promise<Response> {
  const { query, words } = answer
  const language = languageNames.of(query.to)
  const content = await renderWords({
    to: query.to,
    words: words.map((word) => ({
      word,
      path: formatPath({ word, from: query.to, to: query.from }),
    })),
    message: words.length === 0 ? `No ${language} word for “${query.word}”` : null,
  })
  return renderPage(event, { title: `${query.word} in ${language}`, content })
}

export async function renderErrorPage(
  event: H3Event,
  error: { status: number; message: string },
): Promise<Response> {
  const content = await renderWords({ to: 'en', words: [], message: error.message })
  return renderPage(event, { title: 'word-graph', content, status: error.status })
}
