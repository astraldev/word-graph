import { readFile, writeFile } from 'node:fs/promises'

import { defineCommand, runMain } from 'citty'
import { consola } from 'consola'
import { difference } from 'es-toolkit'

import { databasePath } from '#src/config.ts'
import { WordGraph } from '#src/core/graph/word-graph.ts'
import { makeMap } from '#src/make-map.ts'
import { openWords } from '#src/storage.ts'

const command = defineCommand({
  meta: {
    name: 'make-map',
    description: 'Look up a file of words and save the answers as JSON',
  },
  args: {
    from: { type: 'string', description: 'Language of the words', required: true },
    to: { type: 'string', description: 'Language of the answers', required: true },
    input: {
      type: 'string',
      description: 'File with one word on each line, and optionally a tab and a text',
      required: true,
    },
    output: { type: 'string', description: 'JSON file to write', required: true },
  },
  async run({ args }) {
    const graph = new WordGraph(openWords(databasePath))
    const languages = (await graph.listLanguages()).map((language) => language.code)
    const unknown = difference([args.from, args.to], languages)
    if (unknown.length > 0) {
      consola.error(`No words for ${unknown.join(', ')}. Use any of: ${languages.join(' ')}`)
      process.exitCode = 1
      return
    }

    const lines = await readFile(args.input, 'utf8')
    const map = await makeMap(lines, { graph, from: args.from, to: args.to })
    await writeFile(args.output, `${JSON.stringify(map)}\n`)
    consola.success(`Wrote ${Object.keys(map).length} words to ${args.output}`)
  },
})

await runMain(command)
