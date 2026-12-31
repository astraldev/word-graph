import { getQuery } from 'nitro/h3'
import type { H3Event } from 'nitro/h3'
import { compileTemplate } from 'rendu'

import { languages } from '#server/word-graph.ts'
import type { WordQuery } from '#src/core/graph.ts'

import layoutTemplate from './templates/layout.html' with { type: 'text' }
import searchTemplate from './templates/search.html' with { type: 'text' }
import wordsTemplate from './templates/words.html' with { type: 'text' }

const renderLayout = compileTemplate(layoutTemplate, { stream: false })
const renderSearch = compileTemplate(searchTemplate, { stream: false })
const renderWords = compileTemplate(wordsTemplate, { stream: false })

const languageNames = new Intl.DisplayNames('en', { type: 'language' })

/** Whether the caller is a browser that opens a page. Others get JSON. */
export function wantsPage(event: H3Event): boolean {
  return event.req.headers.get('accept')?.includes('text/html') ?? false
}

export async function renderSearchPage(event: H3Event): Promise<Response> {
  const codes = languages.map((language) => language.code)
  const examples = [
    { word: 'voler', from: 'fr', to: 'en' },
    { word: 'كتاب', from: 'ar', to: 'es' },
    { word: 'corazón', from: 'es', to: 'en' },
    { word: 'movie', from: 'en', to: 'en' },
  ]
    .filter((example) => codes.includes(example.from) && codes.includes(example.to))
    .map((example) => ({
      word: example.word,
      path: formatPath(example),
      from: languageNames.of(example.from),
      to: languageNames.of(example.to),
    }))

  return renderPage(event, { title: 'word-graph', content: await renderSearch({ examples }) })
}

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
    message:
      words.length === 0
        ? `No ${language} word for “${query.word}”. Try its base form, such as “book” for “books”.`
        : null,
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

/** Put the content under the search form, which keeps what was asked. */
async function renderPage(
  event: H3Event,
  page: { title: string; content: unknown; status?: number },
): Promise<Response> {
  const asked: Record<string, unknown> = getQuery(event)
  const readAsked = (name: string, fallback = '') =>
    typeof asked[name] === 'string' ? asked[name] : fallback

  const document = await renderLayout({
    title: page.title,
    content: page.content,
    query: {
      word: readAsked('word'),
      from: readAsked('from', 'en'),
      to: readAsked('to', languages.at(-1)?.code),
    },
    languages: languages.map(({ code }) => ({ code, name: languageNames.of(code) })),
  })
  return new Response(String(document), {
    status: page.status ?? 200,
    headers: { 'content-type': 'text/html; charset=utf-8', vary: 'accept' },
  })
}

function formatPath(query: WordQuery): string {
  return `/v1/words?${new URLSearchParams({ ...query })}`
}
