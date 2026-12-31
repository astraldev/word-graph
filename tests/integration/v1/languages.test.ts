import { expect, it } from 'vitest'

import { useTestApi } from '#tests/support/test-api.ts'

const { ask } = useTestApi()

it('lists the languages', async () => {
  const { body } = await ask('/v1/languages')

  expect(body.languages).toEqual(['ar', 'de', 'en', 'es', 'fr'])
})
