import { expect, it } from 'vitest'

import { readValues, testLanguages, useTestApi } from '#tests/support/test-api.ts'

const { open } = useTestApi()

it('lets a person choose any of the languages', async () => {
  const { page } = await open('/')

  expect(readValues(page)).toEqual(expect.arrayContaining(testLanguages))
})

it('shows the words of a question, and links each one', async () => {
  const { status, page } = await open('/', { word: 'heart', from: 'en', to: 'es' })

  expect(status).toBe(200)
  expect(readValues(page)).toContain('corazón')
  expect(page).toContain('from=es')
})

it('shows what is wrong, and never runs what was typed', async () => {
  const typed = '"><script>alert(1)</script>'
  const { status, page } = await open('/', { word: typed, from: 'en', to: 'es' })

  expect(status).toBe(400)
  expect(page).toContain('data-view="message"')
  expect(page).not.toContain('<script>')
})

it('says so when there is no such page', async () => {
  const { status, page } = await open('/nothing')

  expect(status).toBe(404)
  expect(page).toContain('data-view="message"')
})
