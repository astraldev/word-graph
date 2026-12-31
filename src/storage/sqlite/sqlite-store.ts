import Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { uniq } from 'es-toolkit'

import type { Language, Translation, WordStore } from '#src/core/contracts/word-store.ts'
import { toPlain } from '#src/core/spelling.ts'

import { edges, forms, providers, words } from './schema.ts'

/** Reads the graph from one SQLite file, which `SqliteWriter` made. */
export class SqliteStore implements WordStore {
  private readonly db: BetterSQLite3Database
  private readonly providers: { bit: number; name: string }[]

  private constructor(file: Database.Database) {
    this.db = drizzle(file)
    this.providers = this.db.select().from(providers).all()
  }

  /** Open an existing file. Throws when there is none. */
  static open(path: string): SqliteStore {
    return new SqliteStore(new Database(path, { readonly: true, fileMustExist: true }))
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

  async findBaseWords(language: string, form: string): Promise<number[]> {
    return this.listFormRows(language, toPlain(form))
      .filter((row) => row.form === form)
      .map((row) => row.id)
  }

  async findPlainBaseWords(language: string, plain: string): Promise<number[]> {
    return uniq(this.listFormRows(language, plain).map((row) => row.id))
  }

  async listBases(language: string, form: string): Promise<string[]> {
    return uniq(this.listFormRows(language, toPlain(form)).map((row) => row.base))
  }

  async listTranslations(wordId: number, language: string): Promise<Translation[]> {
    const rows = this.db
      .select({
        wordId: words.id,
        spelling: words.spelling,
        score: edges.score,
        providers: edges.providers,
      })
      .from(edges)
      .innerJoin(words, eq(words.id, edges.otherId))
      .where(and(eq(edges.wordId, wordId), eq(edges.language, language)))
      .orderBy(edges.place)
      .all()

    return rows.map((row) => ({
      ...row,
      score: row.score / 1000,
      providers: this.providers
        .filter((provider) => (row.providers & provider.bit) !== 0)
        .map((provider) => provider.name),
    }))
  }

  private listFormRows(language: string, plain: string) {
    return this.db
      .select({ id: words.id, base: words.spelling, form: forms.spelling })
      .from(forms)
      .innerJoin(words, eq(words.id, forms.wordId))
      .where(and(eq(forms.plain, plain), eq(words.language, language)))
      .all()
  }
}
