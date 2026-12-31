import { readFile, writeFile } from 'node:fs/promises'

import { parseYAML, stringifyYAML } from 'confbox'
import { round, snakeCase } from 'es-toolkit'
import type { TestContext } from 'vitest'
import { expect } from 'vitest'

/** The typical time of each case in milliseconds, by suite. */
type Baseline = Record<string, Record<string, number>>

interface Measured {
  run: () => unknown
  /** How often to run it. Only for slow work, since quick work runs for a fixed time. */
  iterations?: number
}

const path = 'tests/benchmarks/baseline.yaml'

/**
 * Measure something, and fail when it is more than a quarter slower than its baseline, which is found
 * by the names of the suite and the test. With `UPDATE_BASELINE` set, the result becomes the new one.
 */
export async function compareWithBaseline(
  { bench, task }: Pick<TestContext, 'bench' | 'task'>,
  { run, iterations }: Measured,
): Promise<void> {
  const suite = snakeCase(task.suite?.name ?? '')
  const name = snakeCase(task.name)

  const { latency } = await bench(task.name, async () => {
    await run()
  }).run(iterations ? { iterations, time: 0, warmupIterations: 1, warmupTime: 0 } : {})

  const baseline = parseYAML<Baseline>(await readFile(path, 'utf8'))
  if (process.env.UPDATE_BASELINE) {
    baseline[suite] = { ...baseline[suite], [name]: round(latency.p50, 3) }
    await writeFile(path, stringifyYAML(baseline))
    return
  }

  const expected = baseline[suite]?.[name]
  expect(expected, `${path} has no ${suite}.${name}`).toBeDefined()
  expect(latency.p50, 'milliseconds, at most a quarter slower').toBeLessThan(expected! * 1.25)
}
