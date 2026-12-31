import type { H3Event } from 'nitro/h3'
import { compileTemplate } from 'rendu'

import { formatPath, languageNames, renderPage } from '#server/pages/layout/layout.ts'
import { languages } from '#server/word-graph.ts'

import searchTemplate from './search.html' with { type: 'text' }

const renderSearch = compileTemplate(searchTemplate, { stream: false })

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
