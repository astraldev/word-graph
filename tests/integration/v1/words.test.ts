import { expect, it } from 'vitest'

import { readValues, useTestApi } from '#tests/support/test-api.ts'

const { ask, open } = useTestApi()

it('finds a translation that only the other language lists', async () => {
  const { body } = await ask('/v1/words', { word: 'animé', from: 'fr', to: 'en' })

  expect(body).toEqual({
    words: expect.arrayContaining(['bustling', 'busy']),
    meta: {
      word: 'animé',
      from: 'fr',
      to: 'en',
      count: 2,
      match: 'exact',
      confidence: expect.any(Number),
      sources: ['wikdict'],
    },
  })
})

it('connects two languages that have no dictionary between them', async () => {
  const { body } = await ask('/v1/words', { word: 'كتاب', from: 'ar', to: 'es' })

  expect(body.words).toEqual(['libro'])
})

it('connects two languages that come from different providers', async () => {
  const { body } = await ask('/v1/words', { word: 'كتاب', from: 'ar', to: 'de' })

  expect(body.words).toEqual(['Buch'])
})

it.each([
  { word: 'قطة', from: 'ar', to: 'es', found: ['gato'] },
  { word: 'gato', from: 'es', to: 'ar', found: ['قطة'] },
])('connects $from to $to through PanLex, without words in other letters', async (lookup) => {
  const { found, ...query } = lookup
  const { body } = await ask('/v1/words', query)

  expect(body.words).toEqual(found)
  expect(body.meta.sources).toEqual(['panlex'])
})

it('leaves out a PanLex word that no other language shares', async () => {
  const { body } = await ask('/v1/words', { word: 'chucho', from: 'es', to: 'ar' })

  expect(body.meta.match).toBeNull()
})

it('guesses nothing for a word without a translation in a connected language', async () => {
  const { body } = await ask('/v1/words', { word: 'ledger', from: 'en', to: 'es' })

  expect(body.words).toEqual([])
})

it('keeps the meanings of a word apart when it connects two languages', async () => {
  const { body } = await ask('/v1/words', { word: 'rive', from: 'fr', to: 'es' })

  expect(body.words).toEqual(['orilla'])
})

it('puts the word that shares the most meanings first', async () => {
  const { body } = await ask('/v1/words', { word: 'كتب', from: 'ar', to: 'es' })

  expect(body.words).toEqual(['escribir', 'registrar'])
})

it('puts the word first that other languages confirm', async () => {
  const { body } = await ask('/v1/words', { word: 'livre', from: 'fr', to: 'ar' })

  expect(body.words).toEqual(['كتاب', 'جنيه'])
})

it('is less sure when two words fit equally well', async () => {
  const sure = await ask('/v1/words', { word: 'كتاب', from: 'ar', to: 'es' })
  const unsure = await ask('/v1/words', { word: 'animé', from: 'fr', to: 'en' })

  expect(unsure.body.meta.confidence).toBeLessThan(sure.body.meta.confidence)
  expect(sure.body.meta.confidence).toBeLessThanOrEqual(1)
})

it('is not sure of anything when it finds no word', async () => {
  const { body } = await ask('/v1/words', { word: 'zzz', from: 'en', to: 'es' })

  expect(body.meta.confidence).toBe(0)
})

it('finds similar words in the same language', async () => {
  const { body } = await ask('/v1/words', { word: 'animé', from: 'fr', to: 'fr' })

  expect(body.words).toEqual(['trépidant'])
})

it('finds a word typed without its accents, and says so', async () => {
  const { body } = await ask('/v1/words', { word: 'Corazon', from: 'es', to: 'en' })

  expect(body.words).toEqual(['heart'])
  expect(body.meta.match).toBe('plain')
})

it.each([
  ['libros', 'book'],
  ['corazones', 'heart'],
])('finds the base word of the form `%s`, and says so', async (word, translation) => {
  const { body } = await ask('/v1/words', { word, from: 'es', to: 'en' })

  expect(body.words).toEqual([translation])
  expect(body.meta.match).toBe('form')
})

it('finds a form typed with a capital', async () => {
  const { body } = await ask('/v1/words', { word: 'Libros', from: 'es', to: 'en' })

  expect(body.words).toEqual(['book'])
  expect(body.meta.match).toBe('plain')
})

it('answers with an empty list for a word it does not have', async () => {
  const { status, body } = await ask('/v1/words', { word: 'zzz', from: 'en', to: 'es' })

  expect(status).toBe(200)
  expect(body.words).toEqual([])
})

it('leaves out phrases and signs', async () => {
  const { body } = await ask('/v1/words', { word: 'bank', from: 'en', to: 'fr' })

  expect(body.words.toSorted()).toEqual(['banque', 'rive'])
})

it.each([
  ['word', { from: 'en', to: 'es' }],
  ['word', { word: 'red car', from: 'en', to: 'es' }],
  ['word', { word: 'a'.repeat(9), from: 'en', to: 'es' }],
  ['to', { word: 'book', from: 'en', to: 'xx' }],
  ['contxt', { word: 'book', from: 'en', to: 'es', contxt: 'a' }],
])('refuses a request and names `%s`: %o', async (param, query) => {
  const { status, body } = await ask('/v1/words', query)

  expect(status).toBe(400)
  expect(body.error).toEqual({
    code: 'invalid_parameter',
    param,
    message: expect.any(String),
  })
})

it('lets an answer be reused, but not an error', async () => {
  const answer = await ask('/v1/words', { word: 'book', from: 'en', to: 'es' })
  const error = await ask('/v1/words', { word: 'book', from: 'en', to: 'xx' })
  const page = await open('/v1/words', { word: 'book', from: 'en', to: 'es' })

  expect(answer.cache).toContain('public')
  expect(page.cache).toContain('public')
  expect(error.cache).toBeNull()
})

it('answers a browser with a page that has the words', async () => {
  const { status, page } = await open('/v1/words', { word: 'heart', from: 'en', to: 'es' })

  expect(status).toBe(200)
  expect(readValues(page)).toContain('corazón')
})

it('shows a browser what is wrong, and never runs what was typed', async () => {
  const typed = '"><script>alert(1)</script>'
  const { status, page } = await open('/v1/words', { word: typed, from: 'en', to: 'es' })

  expect(status).toBe(400)
  expect(page).toContain('data-view="message"')
  expect(page).not.toContain('<script>')
})
