import type { WordGraph } from './core/graph/word-graph.ts'
import { listWords } from './core/spelling.ts'

interface MapOptions {
  graph: WordGraph
  /** Language code of the words. */
  from: string
  /** Language code of the answers. */
  to: string
}

/**
 * Look up many words at once. Each line has a word, and can have a tab and a text after it. With a
 * text, only the words of that text that translate the word are kept. A word without an answer is
 * left out.
 */
export async function makeMap(
  lines: string,
  options: MapOptions,
): Promise<Record<string, string[]>> {
  const { graph, from, to } = options
  const rows = splitRows(lines)

  // A word often comes with many texts. Joined, they need one lookup.
  const answers: [string, string[]][] = []
  for (const [word = '', group] of Map.groupBy(rows, ([first = '']) => first)) {
    const text = group.map(([, item = '']) => item).join('\n')
    const query = { word, from, to }
    const found = text.trim()
      ? await graph.findInText(query, text)
      : (await graph.find(query)).words
    if (found.length > 0) {
      answers.push([word, found])
    }
  }
  return Object.fromEntries(answers)
}

/** The words that `makeMap` will look up, by language: each word, and the words of its texts. */
export function listMapWords(
  lines: string,
  languages: Pick<MapOptions, 'from' | 'to'>,
): Map<string, Set<string>> {
  const words = new Map([
    [languages.from, new Set<string>()],
    [languages.to, new Set<string>()],
  ])
  for (const [word = '', text = ''] of splitRows(lines)) {
    words.get(languages.from)?.add(word)
    for (const textWord of listWords(text)) {
      words.get(languages.to)?.add(textWord)
    }
  }
  return words
}

function splitRows(lines: string): string[][] {
  return lines
    .split(/\r?\n/)
    .map((line) => line.split('\t'))
    .filter(([word]) => word)
}
