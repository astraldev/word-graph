import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import Database from 'better-sqlite3'

/** Meaning number, then the word. */
const wordnet: Record<string, string[][]> = {
  'arb/wn-data-arb': [
    ['13686311-n', 'جنيه'],
    ['06410904-n', 'كِتاب'],
    ['01698271-v', 'كتب'],
    ['01000214-v', 'كتب'],
  ],
  'eng/wn-data-eng': [
    ['13686311-n', 'pound'],
    ['06410904-n', 'book'],
    ['01698271-v', 'write'],
    ['08008335-n', 'United Nations'],
  ],
  'fra/wn-data-fra': [
    ['13686311-n', 'livre'],
    ['06410904-n', 'livre'],
  ],
  'mcr/wn-data-spa': [
    ['06410904-n', 'libro'],
    ['01698271-v', 'escribir'],
    ['01000214-v', 'escribir'],
    ['01000214-v', 'registrar'],
    ['08008335-n', 'Naciones Unidas'],
  ],
}

/** Entry, meaning, word, translations. */
const wikdict: Record<string, string[][]> = {
  'en-fr': [
    ['eng/book__Noun__1', 'collection of paper', 'book', 'livre'],
    ['eng/ledger__Noun__1', 'book of accounts', 'ledger', 'livre'],
    ['eng/bustling__Adjective__1', 'full of noisy activity', 'bustling', 'animé | trépidant'],
    ['eng/bank__Noun__1', 'institution', 'bank', 'banque'],
    ['eng/bank__Noun__2', 'edge of river or lake', 'bank', 'rive | &'],
    ['eng/shoe__Noun__1', 'footwear', 'shoe', 'chaussure'],
    ['eng/spikes__Noun__1', 'running shoes with spikes', 'spikes', 'chaussures'],
  ],
  'fr-en': [['fra/animé__adj__1', 'Excité, actif', 'animé', 'busy | full of life']],
  'en-es': [
    ['eng/bank__Noun__1', 'institution', 'bank', 'banco'],
    ['eng/bank__Noun__2', 'edge of river or lake', 'bank', 'orilla'],
    ['eng/heart__Noun__1', 'an organ', 'heart', 'corazón'],
  ],
  'es-en': [],
  'en-de': [['eng/book__Noun__1', 'collection of paper', 'book', 'Buch']],
  'de-en': [],
}

/** Meaning number, then the word. */
const panlex: Record<string, string[][]> = {
  arb: [
    ['1', 'قطة'],
    ['1', 'qitta'],
    ['3', 'قلوب'],
  ],
  spa: [
    ['1', 'gato'],
    ['1', 'gato doméstico'],
    ['2', 'chucho'],
    ['3', 'corazones'],
  ],
}

/** Base word, then its form. */
const unimorph: Record<string, string[][]> = {
  eng: [['heart', 'hearts']],
  fra: [['chaussure', 'chaussures']],
  spa: [
    ['libro', 'libro'],
    ['libro', 'libros'],
    ['escribir', 'he escrito'],
  ],
}

/** Answer the downloads of the providers with a few words. An unknown address gives a 404. */
export async function fakeDownloads(address: string): Promise<Response> {
  const [, wordnetFile] = /\/wns\/(.+)\.tab$/.exec(address) ?? []
  const wordnetRows = wordnet[wordnetFile ?? '']
  if (wordnetRows) {
    return new Response(
      wordnetRows.map(([meaning, word]) => `${meaning}\tlemma\t${word}`).join('\n'),
    )
  }

  const [, panlexFile] = /\/data\/(\w+)\.tsv$/.exec(address) ?? []
  if (panlexFile) {
    const rows = panlex[panlexFile] ?? []
    return new Response(
      [
        'id\tlangvar\ttxt\ttxt_degr\tmeaning\tlangvar_uid',
        ...rows.map(
          ([meaning, word]) => `7\t7\t${word}\t${word}\t${meaning}\t${panlexFile}-000`,
        ),
      ].join('\n'),
    )
  }

  const [, unimorphFile] = /\/unimorph\/(\w+)\//.exec(address) ?? []
  if (unimorphFile) {
    const rows = unimorph[unimorphFile] ?? [['a', 'b']]
    return new Response(rows.map(([base, form]) => `${base}\t${form}\tN;PL`).join('\n'))
  }

  if (address.endsWith('/lemmatization-es.txt')) {
    return new Response('corazón\tcorazones\r\n')
  }
  if (address.includes('/lemmatization-')) {
    return new Response('')
  }

  const [, pair] = /\/(\w\w-\w\w)\.sqlite3$/.exec(address) ?? []
  const wikdictRows = wikdict[pair ?? '']
  return wikdictRows
    ? new Response(createDictionary(wikdictRows))
    : new Response(null, { status: 404 })
}

function createDictionary(rows: string[][]): Uint8Array<ArrayBuffer> {
  const folder = mkdtempSync(join(tmpdir(), 'fake-wikdict-'))
  const file = join(folder, 'dictionary.sqlite3')

  const dictionary = new Database(file)
  dictionary.exec(
    'CREATE TABLE translation (lexentry, sense, written_rep, trans_list, is_good DEFAULT 1)',
  )
  const insert = dictionary.prepare(
    'INSERT INTO translation (lexentry, sense, written_rep, trans_list) VALUES (?, ?, ?, ?)',
  )
  for (const row of rows) {
    insert.run(row)
  }
  dictionary.close()

  const content = new Uint8Array(readFileSync(file))
  rmSync(folder, { recursive: true })
  return content
}
