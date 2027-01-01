import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { analyserConfig, wordsFolder } from '#src/config.ts'
import type { BaseFinder } from '#src/core/contracts/base-finder.ts'

const run = promisify(execFile)

/**
 * Base words from the Rust word analyser in `crates/word-analyser`, which uses rules for endings instead
 * of lists of forms. It runs once for all words of a language, before any lookup.
 */
export class AnalyserBases implements BaseFinder {
  /** The best base word of each word, by language. */
  private readonly bases: Map<string, Map<string, string>>

  private constructor(bases: Map<string, Map<string, string>>) {
    this.bases = bases
  }

  /** Analyse every word that will be looked up, by language. Needs cargo. */
  static async load(words: Map<string, Set<string>>): Promise<AnalyserBases> {
    const entries = await Promise.all(
      [...words].map(async ([language, list]) => {
        const found = await analyse(language, [...list])
        const best = Object.entries(found).map(([word, [base = '']]): [string, string] => [
          word,
          base,
        ])
        return [language, new Map(best)] as const
      }),
    )
    return new AnalyserBases(new Map(entries))
  }

  async findBase(language: string, word: string): Promise<string | undefined> {
    return this.bases.get(language)?.get(word.toLowerCase())
  }
}

async function analyse(language: string, words: string[]): Promise<Record<string, string[]>> {
  const { manifest, binary } = analyserConfig
  const options = ['--release', '--quiet', '--manifest-path', manifest, '--bin', binary]
  const task = run(
    'cargo',
    ['run', ...options, '--', '--lang', language, '--words', wordsFolder],
    {
      maxBuffer: 256 * 1024 * 1024,
    },
  )
  task.child.stdin?.end(words.map((word) => word.toLowerCase()).join('\n'))
  const { stdout } = await task
  return JSON.parse(stdout)
}
