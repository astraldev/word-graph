// Measures how many English words of lantice's French and Spanish stories get a link, for each saved
// link run and each prototype fix, and draws the samples that were judged. Reads lantice's own code.
//
// node measure.ts --lantice <lantice> --runs <runs folder> --samples <folder to write>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: { lantice: { type: 'string' }, runs: { type: 'string' }, samples: { type: 'string' } },
})
if (!values.lantice || !values.runs) {
  throw new Error('Pass --lantice <lantice checkout> and --runs <folder of link runs>.')
}
const lantice = resolve(values.lantice)
const runs = resolve(values.runs)

const { loadStories } = await import(join(lantice, 'scripts/corpus/output/load-corpus.ts'))
const { SentenceTokenizer } = await import(join(lantice, 'shared/utils/tokenizer/sentence-tokenizer.ts'))
const { findLanguageRules } = await import(join(lantice, 'shared/utils/tokenizer/language-rules.ts'))

const wordsConfig = {
  /** English words left out of every count, as lantice's English stop words. */
  left: new Set('a an the of to in at and'.split(' ')),
  /** Closed-class English words that the small-words fix lets link to a stop word or an elided word. */
  small: new Set(
    ('i you he she it we they me him her us them my your his its our their this that these those ' +
      'one for with on from by about into over under is are was were am be been there here not no who ' +
      'what which when where why how all some any each every than as but or so if very too also').split(' '),
  ),
  pronouns: new Set('i you he she it we they'.split(' ')),
  objects: new Set('me you him her it us them'.split(' ')),
  particles: new Set('up down back out off away over around along through'.split(' ')),
  /** French words that lantice's tokenizer keeps in front of the next word, with an apostrophe. */
  elided: {
    "j'": ['je'], "l'": ['le', 'la'], "c'": ['ce', 'cela'], "m'": ['me', 'moi'], "t'": ['te', 'toi'],
    "s'": ['se'], "n'": ['ne'], "d'": ['de'], "qu'": ['que'],
  } as Record<string, string[]>,
}

type Links = Map<string, string[]>
interface Fixes {
  /** Take the first translation that the sentence has, instead of the first word of the sentence. */
  rank?: boolean
  small?: boolean
  pronouns?: boolean
  particles?: boolean
}
interface Row {
  word: string
  isName: boolean
  target: string | null
  source: string
  targetText: string
}

const english = new SentenceTokenizer({ language: 'en' })
const stories = await loadStories(join(lantice, 'public/corpus'))

function readLinks(run: string, language: string): Links {
  return new Map(Object.entries(JSON.parse(readFileSync(join(runs, run, `${language}.json`), 'utf8'))))
}

/** Link every English word of a language's stories the way lantice's LinkedWords does, plus the fixes. */
function link(language: string, links: Links, fixes: Fixes, ranked: Links): Row[] {
  const { stopWords } = findLanguageRules(language)
  const rows: Row[] = []
  for (const story of stories.filter((item: { language: string }) => item.language === language)) {
    for (const sentence of story.sentences) {
      const targets = sentence.tokens.map((token: { text: string; leadingPunct?: string }) => ({
        text: token.text,
        word: token.text.toLocaleLowerCase(language),
        elided: (token.leadingPunct ?? '').toLocaleLowerCase(language).match(/\p{L}+'$/u)?.[0],
      }))
      const tokens = english.tokenize(sentence.sourceText)
      const found: (string | undefined)[] = tokens.map((token: { text: string }) => {
        const key = token.text.toLocaleLowerCase('en')
        if (wordsConfig.left.has(key)) {
          return undefined
        }
        const translations = links.get(key) ?? []
        const isSmall = fixes.small && wordsConfig.small.has(key)
        // A stop word counts only for a small word that ranks it first or second.
        const isAllowed = (word: string) =>
          !stopWords.has(word) || (isSmall && [0, 1].includes((ranked.get(key) ?? []).indexOf(word)))
        const matches = (target: (typeof targets)[number], word: string) =>
          (target.word === word && isAllowed(word)) ||
          (isSmall && wordsConfig.elided[target.elided ?? '']?.includes(word))
        if (fixes.rank) {
          for (const word of translations) {
            const target = targets.find((item: (typeof targets)[number]) => matches(item, word))
            if (target) {
              return target.text
            }
          }
          return undefined
        }
        return targets.find((item: (typeof targets)[number]) =>
          translations.some((word) => matches(item, word)),
        )?.text
      })

      tokens.forEach((token: { text: string }, index: number) => {
        const key = token.text.toLowerCase()
        if (found[index]) {
          return
        }
        // A pronoun that the sentence leaves out takes the word of the verb after it.
        if (fixes.pronouns && wordsConfig.pronouns.has(key)) {
          found[index] = found[index + 1] ?? found[index + 2]
        }
        // A particle takes the word of the closest linked word before it that is not an object.
        if (fixes.particles && wordsConfig.particles.has(key)) {
          for (let back = 1; back <= 3 && index - back >= 0; back++) {
            const before = tokens[index - back].text.toLowerCase()
            if (found[index - back] && !wordsConfig.objects.has(before)) {
              found[index] = found[index - back]
              break
            }
          }
        }
      })

      tokens.forEach((token: { text: string }, index: number) => {
        const key = token.text.toLowerCase()
        if (wordsConfig.left.has(key)) {
          return
        }
        const starts = index === 0 || /[.!?]["'”’)]*$/.test(tokens[index - 1]?.trailingPunct ?? '')
        const isName = !starts && token.text !== 'I' && /^\p{Lu}/u.test(token.text)
        const target = found[index] ?? null
        rows.push({ word: key, isName, target, source: sentence.sourceText, targetText: sentence.targetText })
      })
    }
  }
  return rows
}

/**
 * A shuffle with its own seed, so that the judged samples can be drawn again. The samples of the fixes
 * share one, in the order they are drawn.
 */
function createShuffle(seed: number) {
  let state = seed
  const random = () => (state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  return <T>(list: T[]): T[] => {
    for (let index = list.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1))
      ;[list[index], list[other]] = [list[other], list[index]]
    }
    return list
  }
}

function formatSample(rows: (Row & { old: string | null })[], language: string): string {
  return rows
    .map(
      (row, index) =>
        `${index + 1}. ${row.word} → ${row.target}${row.old ? ` (was ${row.old})` : ''}\n` +
        `   EN: ${row.source}\n   ${language.toUpperCase()}: ${row.targetText}`,
    )
    .join('\n')
}

const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1)}%`
const samples: string[] = []
const shuffleFixes = createShuffle(7)

for (const language of ['fr', 'es']) {
  const ranked = readLinks('ranking-irregulars', language)
  const variants: [string, string, Fixes][] = [
    ['main', 'main', {}],
    ['analyser', 'analyser', {}],
    ['small words', 'analyser', { small: true }],
    ['pronouns', 'analyser', { pronouns: true }],
    ['particles', 'analyser', { particles: true }],
    ['ranking', 'ranking', { rank: true }],
    ['irregulars', 'irregulars', {}],
    ['ranking+irregulars', 'ranking-irregulars', { rank: true }],
    ['all four', 'ranking-irregulars', { rank: true, small: true, pronouns: true, particles: true }],
  ]
  const main = link(language, readLinks('main', language), {}, ranked)
  const analyser = link(language, readLinks('analyser', language), {}, ranked)

  for (const [name, run, fixes] of variants) {
    const rows = link(language, readLinks(run, language), fixes, ranked)
    const plain = rows.filter((row) => !row.isName)
    const linked = (list: Row[]) => list.filter((row) => row.target).length
    console.log(
      `${language} ${name.padEnd(20)} with names ${percent(linked(rows), rows.length)}, ` +
        `without ${percent(linked(plain), plain.length)} (${linked(plain)} of ${plain.length})`,
    )

    // Against the run before it: main for the analyser, the analyser for each fix.
    const before = name === 'analyser' ? main : analyser
    const gained: (Row & { old: string | null })[] = []
    const changed: (Row & { old: string | null })[] = []
    rows.forEach((row, index) => {
      const old = before[index].target
      if (row.target && !old) {
        gained.push({ ...row, old })
      } else if (row.target && old && old.toLowerCase() !== row.target.toLowerCase()) {
        changed.push({ ...row, old })
      }
    })
    if (name === 'analyser') {
      // One row for each pair, in the order first met, then 40 of them.
      const pairs = new Map<string, Row & { old: string | null }>()
      for (const row of rows.flatMap((item, index) => {
        const old = main[index].target
        const isNew = item.target && (!old || old.toLowerCase() !== item.target.toLowerCase())
        return isNew ? [{ ...item, old }] : []
      })) {
        pairs.set(`${row.word}\t${row.target?.toLowerCase()}`, pairs.get(`${row.word}\t${row.target?.toLowerCase()}`) ?? row)
      }
      samples.push(`## ${language} analyser\n${formatSample(createShuffle(42)([...pairs.values()]).slice(0, 40), language)}`)
    } else if (name !== 'main' && name !== 'all four') {
      const picked = [...shuffleFixes(gained).slice(0, 10), ...shuffleFixes(changed).slice(0, 8)]
      samples.push(`## ${language} ${name}\n${formatSample(picked, language)}`)
    }
  }
}

if (values.samples) {
  writeFileSync(join(resolve(values.samples), 'drawn.txt'), `${samples.join('\n\n')}\n`)
}
