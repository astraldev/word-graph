import type { SharedMeaning } from './word-store.ts'

export interface RankedWord {
  id: number
  spelling: string
  language: string
  score: number
}

/**
 * List each word once, best first. A word gains from every meaning it shares, and gains more
 * from a meaning that few other words have.
 */
export function rankWords(shared: SharedMeaning[]): RankedWord[] {
  const words = new Map<number, RankedWord>()

  for (const sharing of Map.groupBy(shared, (item) => item.meaningId).values()) {
    for (const { wordId: id, spelling, language } of sharing) {
      const score = (words.get(id)?.score ?? 0) + 1 / Math.sqrt(sharing.length)
      words.set(id, { id, spelling, language, score })
    }
  }

  return sortByScore([...words.values()])
}

/** What a word of another language says about the answers. */
export interface Vote {
  voter: RankedWord
  /** The answers it would give itself, best first. */
  choices: RankedWord[]
}

/** Raise the words that others also choose. A voter counts by how close it is to the question. */
export function addVotes(words: RankedWord[], votes: Vote[]): RankedWord[] {
  const closeness = votes.reduce((sum, { voter }) => sum + voter.score, 0)
  const raises = new Map<number, number>()

  for (const { voter, choices } of votes) {
    const best = choices[0]?.score ?? 1
    for (const choice of choices) {
      const raise = (voter.score / closeness) * (choice.score / best)
      raises.set(choice.id, (raises.get(choice.id) ?? 0) + raise)
    }
  }

  return sortByScore(
    // All voters together count as much as two shared meanings.
    words.map((word) => ({ ...word, score: word.score + 2 * (raises.get(word.id) ?? 0) })),
  )
}

/**
 * How likely the first word is right, from 0 to 1. It is high when much supports the first word
 * and little supports the second. Squaring the doubt made it match how often common words were right.
 */
export function readConfidence(words: RankedWord[]): number {
  const [first, second] = words
  if (!first) {
    return 0
  }
  const rest = (second?.score ?? 0) + 1
  const doubt = rest / (first.score + rest)
  return 1 - doubt ** 2
}

function sortByScore(words: RankedWord[]): RankedWord[] {
  return words.toSorted((a, b) => b.score - a.score)
}
