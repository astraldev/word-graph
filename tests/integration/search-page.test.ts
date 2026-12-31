import { expect, it } from 'vitest'

import { readValues, testLanguages, useTestApi } from '#tests/support/test-api.ts'

const { open } = useTestApi()

it('lets a person choose any of the languages', async () => {
  const { page } = await open('/')

  expect(readValues(page)).toEqual(expect.arrayContaining(testLanguages))
})
