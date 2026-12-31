import { getQuery } from 'nitro/h3'
import type { H3Event } from 'nitro/h3'
import { compileTemplate } from 'rendu'

import { languages } from '#server/word-graph.ts'
import type { WordQuery } from '#src/core/graph/word-graph.ts'

import layoutTemplate from './layout.html' with { type: 'text' }

const renderLayout = compileTemplate(layoutTemplate, { stream: false })

/** Names of languages in English, by their code. */
export const languageNames = new Intl.DisplayNames('en', { type: 'language' })

/** Put the content under the search form, which keeps what was asked. */
export async function renderPage(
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

/** The address of a lookup. */
export function formatPath(query: WordQuery): string {
  return `/v1/words?${new URLSearchParams({ ...query })}`
}
