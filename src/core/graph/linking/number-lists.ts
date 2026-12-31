/**
 * Many short lists of numbers, kept in one long array. The lists `[7, 8]`, `[]` and `[9]` become:
 *
 *     values  7 8 9
 *     starts  0 2 2 3
 *
 * The second list starts and ends at 2, so it is empty. There are over a million lists, and as separate arrays
 * each of them would need an object of its own.
 */
export class NumberLists {
  /** Where each list starts in `values`. A list ends where the next one starts. */
  private readonly starts: Uint32Array
  readonly values: Uint32Array

  /** Put `values[i]` in the list with the number `lists[i]`. The values of a list keep their order. */
  constructor(count: number, pairs: { lists: number[]; values: number[] }) {
    // Count the values of each list, one place further on.
    this.starts = new Uint32Array(count + 1)
    for (const list of pairs.lists) {
      this.starts[list + 1]! += 1
    }
    // Then add up the counts from left to right, which gives where each list starts.
    for (let list = 0; list < count; list += 1) {
      this.starts[list + 1]! += this.starts[list]!
    }

    this.values = new Uint32Array(pairs.values.length)
    const next = this.starts.slice()
    for (const [index, list] of pairs.lists.entries()) {
      this.values[next[list]!] = pairs.values[index]!
      next[list]! += 1
    }
  }

  get count(): number {
    return this.starts.length - 1
  }

  /** Where a list starts in `values`. With `end`, a loop can read a list without making an object. */
  start(list: number): number {
    return this.starts[list]!
  }

  end(list: number): number {
    return this.starts[list + 1]!
  }

  read(list: number): Uint32Array {
    return this.values.subarray(this.start(list), this.end(list))
  }
}
