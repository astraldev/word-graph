import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import Database from 'better-sqlite3'
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { alias } from 'drizzle-orm/sqlite-core'

import { toPlain } from '#src/core/spelling.ts'
import type { Language, SharedMeaning, StoredLink, WordStore } from '#src/core/word-store.ts'

import { links, meanings, words } from './schema.ts'

/** Keeps the graph in one SQLite file. */
export class SqliteStore implements WordStore {
  private readonly db: BetterSQLite3Database

  private constructor(file: Database.Database) {
    this.db = drizzle(file)
  }

  /** Open an existing file to read it. Throws when there is none. */
  static open(path: string): SqliteStore {
    return new SqliteStore(new Database(path, { readonly: true, fileMustExist: true }))
  }

  /** Open a file to write to it, with its tables up to date. A missing file is created. */
  static create(path: string): SqliteStore {
    mkdirSync(dirname(path), { recursive: true })
    const store = new SqliteStore(new Database(path))
    migrate(store.db, {
      migrationsFolder: fileURLToPath(new URL('migrations', import.meta.url)),
    })
    return store
  }

  async saveLinks(added: StoredLink[]): Promise<void> {
    // The update changes nothing, but makes SQLite return the id of a row that already exists.
    const saveWord = this.db
      .insert(words)
      .values({
        language: sql.placeholder('language'),
        spelling: sql.placeholder('spelling'),
        plain: sql.placeholder('plain'),
      })
      .onConflictDoUpdate({
        target: [words.language, words.spelling],
        set: { plain: sql`excluded.plain` },
      })
      .returning({ id: words.id })
      .prepare()
    const saveMeaning = this.db
      .insert(meanings)
      .values({
        provider: sql.placeholder('provider'),
        key: sql.placeholder('key'),
      })
      .onConflictDoUpdate({
        target: [meanings.provider, meanings.key],
        set: { key: sql`excluded.key` },
      })
      .returning({ id: meanings.id })
      .prepare()
    const saveLink = this.db
      .insert(links)
      .values({ meaningId: sql.placeholder('meaningId'), wordId: sql.placeholder('wordId') })
      .onConflictDoNothing()
      .prepare()

    this.db.transaction(() => {
      for (const link of added) {
        const { language, spelling, provider, meaning: key } = link
        const word = saveWord.get({ language, spelling, plain: toPlain(spelling) })
        const meaning = saveMeaning.get({ provider, key })
        saveLink.run({ meaningId: meaning.id, wordId: word.id })
      }
    })
  }

  async listLanguages(): Promise<Language[]> {
    return this.db
      .select({
        code: words.language,
        longestWord: sql<number>`max(length(${words.spelling}))`,
      })
      .from(words)
      .groupBy(words.language)
      .orderBy(words.language)
      .all()
  }

  async findWords(language: string, spelling: string): Promise<number[]> {
    return this.db
      .select({ id: words.id })
      .from(words)
      .where(and(eq(words.language, language), eq(words.spelling, spelling)))
      .all()
      .map((word) => word.id)
  }

  async findPlainWords(language: string, plain: string): Promise<number[]> {
    return this.db
      .select({ id: words.id })
      .from(words)
      .where(and(eq(words.language, language), eq(words.plain, plain)))
      .all()
      .map((word) => word.id)
  }

  async areConnected(language: string, other: string): Promise<boolean> {
    const otherLinks = alias(links, 'other_links')
    const otherWords = alias(words, 'other_words')

    const connection = this.db
      .select({ meaningId: links.meaningId })
      .from(words)
      .innerJoin(links, eq(links.wordId, words.id))
      .innerJoin(otherLinks, eq(otherLinks.meaningId, links.meaningId))
      .innerJoin(otherWords, eq(otherWords.id, otherLinks.wordId))
      .where(and(eq(words.language, language), eq(otherWords.language, other)))
      .limit(1)
      .get()
    return connection !== undefined
  }

  async listSharedMeanings(wordIds: number[], language?: string): Promise<SharedMeaning[]> {
    const otherLinks = alias(links, 'other_links')

    return this.db
      .selectDistinct({
        wordId: words.id,
        spelling: words.spelling,
        language: words.language,
        meaningId: meanings.id,
        provider: meanings.provider,
      })
      .from(links)
      .innerJoin(meanings, eq(meanings.id, links.meaningId))
      .innerJoin(otherLinks, eq(otherLinks.meaningId, links.meaningId))
      .innerJoin(words, eq(words.id, otherLinks.wordId))
      .where(
        and(
          inArray(links.wordId, wordIds),
          notInArray(otherLinks.wordId, wordIds),
          language ? eq(words.language, language) : undefined,
        ),
      )
      .all()
  }
}
