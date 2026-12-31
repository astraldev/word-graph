import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { describe, test } from 'vitest'

import { databasePath } from '#src/config.ts'
import { WordGraph } from '#src/core/graph/word-graph.ts'
import { openWords } from '#src/storage.ts'
import { compareWithBaseline } from '#tests/support/compare-with-baseline.ts'

const execute = promisify(execFile)

describe('start', () => {
  test('the server until its first answer', { timeout: 60_000 }, async (context) => {
    const program = `
    const { graph } = await import('./server/word-graph.ts')
    await graph.find({ word: 'livre', from: 'fr', to: 'en' })
  `
    await compareWithBaseline(context, {
      run: () => execute(process.execPath, ['--input-type=module', '--eval', program]),
      iterations: 10,
    })
  })

  test('open the database', async (context) => {
    await compareWithBaseline(context, {
      run: () => new WordGraph(openWords(databasePath)),
    })
  })

  test('list the languages', async (context) => {
    const words = openWords(databasePath)
    await compareWithBaseline(context, {
      run: () => words.listLanguages(),
      iterations: 20,
    })
  })
})
