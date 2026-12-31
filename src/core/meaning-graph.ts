import { readConfidence } from './confidence.ts'
import type { StoredLink } from './word-provider.ts'

export interface Word {
  language: string
  spelling: string
}

/** Leads from one word to another that means the same. */
export interface Edge {
  /** Position of the other word in `words`. */
  to: number
  score: number
  /** Which of `providers` link the two words, one bit for each. */
  providers: number
}

/** Words that mean the same, and how many entries say so. */
interface Meaning {
  words: number[]
  entries: number
  providers: number
}

/**
 * Links words to words through the meanings they share.
 *
 * Words and meanings are the rows and columns of a table. Multiplied by its own mirror image, it gives
 * all links between words. A second multiplication lets the other languages say which links are right.
 */
export class MeaningGraph {
  readonly words: Word[] = []
  readonly providers: string[]
  readonly languages: string[]
  /** The meanings of each word. */
  private readonly meanings: Meaning[][]
  /** The links of each word to each language, before others vote. */
  private readonly direct: Edge[][][]
  /** Pairs of languages, such as `ar es`, that share a meaning. */
  private readonly connected = new Set<string>()

  constructor(links: StoredLink[]) {
    this.providers = [...new Set(links.map((link) => link.provider))].toSorted()
    const meanings = this.joinMeanings(links)

    this.languages = [...new Set(this.words.map((word) => word.language))].toSorted()
    this.meanings = this.words.map(() => [])
    for (const meaning of meanings) {
      for (const word of meaning.words) {
        this.meanings[word]?.push(meaning)
      }
    }
    this.direct = this.words.map((_, word) =>
      this.languages.map((language) => this.follow([word], language)),
    )
    for (const [word, lists] of this.direct.entries()) {
      for (const [index, edges] of lists.entries()) {
        if (edges.length > 0) {
          this.connected.add(`${this.words[word]?.language} ${this.languages[index]}`)
        }
      }
    }
  }

  /** List the words of a language that mean the same as a word, best first. */
  listEdges(word: number, language: string): Edge[] {
    const direct = this.readDirect(word, language)
    const closest = this.follow([word])
    if (direct.length === 0) {
      const pair = `${this.words[word]?.language} ${language}`
      return this.connected.has(pair)
        ? []
        : this.goThrough(closest.slice(0, 3), { word, language })
    }

    const voters = closest.filter((edge) => {
      const voter = this.words[edge.to]?.language
      return voter !== language && voter !== this.words[word]?.language
    })
    return this.addVotes(direct, { voters: voters.slice(0, 5), language })
  }

  /** Number the words, and join entries that have exactly the same words into one meaning. */
  private joinMeanings(links: StoredLink[]): Meaning[] {
    const ids = new Map<string, number>()
    const entries = new Map<string, { words: Set<number>; providers: number }>()

    for (const { language, spelling, provider, meaning } of links) {
      const word = `${language} ${spelling}`
      const id = ids.get(word) ?? ids.size
      if (id === ids.size) {
        ids.set(word, id)
        this.words.push({ language, spelling })
      }

      const key = `${provider} ${meaning}`
      const entry = entries.get(key)
      if (entry) {
        entry.words.add(id)
      } else {
        const providers = 1 << this.providers.indexOf(provider)
        entries.set(key, { words: new Set([id]), providers })
      }
    }

    const meanings = new Map<string, Meaning>()
    for (const entry of entries.values()) {
      const words = [...entry.words].toSorted((a, b) => a - b)
      const key = words.join()
      const known = meanings.get(key)
      if (known) {
        known.entries += 1
        known.providers |= entry.providers
      } else if (words.length > 1) {
        meanings.set(key, { words, entries: 1, providers: entry.providers })
      }
    }
    return [...meanings.values()]
  }

  /**
   * Collect the words that share a meaning with any of these, in one language or in all. A word gains
   * from each shared meaning, and gains more from one that few other words have.
   */
  private follow(from: number[], language?: string): Edge[] {
    const edges = new Map<number, Edge>()

    for (const word of from) {
      for (const meaning of this.meanings[word] ?? []) {
        const others = meaning.words.filter(
          (other) =>
            !from.includes(other) &&
            (language === undefined || this.words[other]?.language === language),
        )
        for (const to of others) {
          const edge = edges.get(to) ?? { to, score: 0, providers: 0 }
          edge.score += meaning.entries / Math.sqrt(others.length)
          edge.providers |= meaning.providers
          edges.set(to, edge)
        }
      }
    }
    return sortEdges([...edges.values()])
  }

  private readDirect(word: number, language: string): Edge[] {
    return this.direct[word]?.[this.languages.indexOf(language)] ?? []
  }

  /** Raise the links that words of other languages also have. A voter counts by how close it is. */
  private addVotes(edges: Edge[], election: { voters: Edge[]; language: string }): Edge[] {
    const { voters, language } = election
    const closeness = voters.reduce((sum, voter) => sum + voter.score, 0)
    const raises = new Map<number, number>()

    for (const voter of voters) {
      const choices = this.readDirect(voter.to, language)
      const best = choices[0]?.score ?? 1
      for (const choice of choices) {
        const raise = (voter.score / closeness) * (choice.score / best)
        raises.set(choice.to, (raises.get(choice.to) ?? 0) + raise)
      }
    }

    return sortEdges(
      // All voters together count as much as two shared meanings.
      edges.map((edge) => ({ ...edge, score: edge.score + 2 * (raises.get(edge.to) ?? 0) })),
    )
  }

  /**
   * Two languages from different providers share no meaning at all. The closest words of any language
   * then stand in for the word. More than a few would bring in other meanings.
   */
  private goThrough(closest: Edge[], goal: { word: number; language: string }): Edge[] {
    const edges = this.follow(
      closest.map((edge) => edge.to),
      goal.language,
    )
    // Both steps have to be right.
    const certainty = readConfidence(closest.map((edge) => edge.score))
    return edges
      .filter((edge) => edge.to !== goal.word)
      .map((edge) => ({ ...edge, score: edge.score * certainty }))
  }
}

/** Sort the best first. Equal ones keep the order of the words, so that every build is the same. */
function sortEdges(edges: Edge[]): Edge[] {
  return edges
    .map((edge) => ({ ...edge, score: Math.round(edge.score * 1000) / 1000 }))
    .toSorted((a, b) => b.score - a.score || a.to - b.to)
}
