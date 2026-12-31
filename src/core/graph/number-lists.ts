/**
 * Many short lists of numbers, one after another in a single array. An array of arrays would need about
 * ten times the memory.
 */
export class NumberLists {
  /** Where each list starts. The last value is where the last list ends. */
  private readonly starts: Uint32Array
  readonly values: Uint32Array

  /** Put each value in its list. The two arrays belong together, and a list keeps their order. */
  constructor(count: number, pairs: { lists: number[]; values: number[] }) {
    this.starts = new Uint32Array(count + 1)
    this.values = new Uint32Array(pairs.values.length)

    for (const list of pairs.lists) {
      this.starts[list + 1]! += 1
    }
    for (let list = 0; list < count; list += 1) {
      this.starts[list + 1]! += this.starts[list]!
    }
    const next = this.starts.slice()
    for (const [index, list] of pairs.lists.entries()) {
      this.values[next[list]!] = pairs.values[index]!
      next[list]! += 1
    }
  }

  get count(): number {
    return this.starts.length - 1
  }

  /** Where a list starts in `values`. */
  start(list: number): number {
    return this.starts[list]!
  }

  /** Where a list ends in `values`. */
  end(list: number): number {
    return this.starts[list + 1]!
  }

  read(list: number): Uint32Array {
    return this.values.subarray(this.starts[list], this.starts[list + 1])
  }
}
