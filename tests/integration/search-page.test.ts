import { expect, it } from 'vitest'

import { readValues, useTestApi } from '#tests/support/test-api.ts'

const { open } = useTestApi()

it('lets a person choose any of the languages', async () => {
  const { page } = await open('/')

  expect(readValues(page)).toEqual(expect.arrayContaining(['ar', 'de', 'en', 'es', 'fr']))
})
