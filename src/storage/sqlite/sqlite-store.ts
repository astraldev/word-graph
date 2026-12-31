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
import type {
  Language,
  SharedMeaning,
  StoredForm,
  StoredLink,
  WordStore,
} from '#src/core/word-store.ts'

import { forms, links, meanings, words } from './schema.ts'

/** Keeps the graph in one SQLite file. */
export class SqliteStore implements WordStore {
  private readonly db: BetterSQLite3Database & { $client: Database.Database }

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

  close(): void {
    this.db.$client.close()
  }

  async saveLinks(added: StoredLink[]): Promise<void> {
    const saveWord = this.db
      .insert(words)
      .values({
        language: sql.placeholder('language'),
        spelling: sql.placeholder('spelling'),
        plain: sql.placeholder('plain'),
      })
      .onConflictDoNothing()
      .returning({ id: words.id })
      .prepare()
    const findWord = this.prepareFindWord()
    const saveMeaning = this.db
      .insert(meanings)
      .values({
        provider: sql.placeholder('provider'),
        key: sql.placeholder('key'),
      })
      .onConflictDoNothing()
      .returning({ id: meanings.id })
      .prepare()
    const findMeaning = this.db
      .select({ id: meanings.id })
      .from(meanings)
      .where(
        and(
          eq(meanings.provider, sql.placeholder('provider')),
          eq(meanings.key, sql.placeholder('key')),
        ),
      )
      .prepare()
    const saveLink = this.db
      .insert(links)
      .values({ meaningId: sql.placeholder('meaningId'), wordId: sql.placeholder('wordId') })
      .onConflictDoNothing()
      .prepare()

    this.db.transaction(() => {
      for (const link of added) {
        const { language, spelling, provider, meaning: key } = link
        // A row that exists is not written again, so a second import leaves the same file.
        const word =
          findWord.get({ language, spelling }) ??
          saveWord.get({ language, spelling, plain: toPlain(spelling) })
        const meaning =
          findMeaning.get({ provider, key }) ?? saveMeaning.get({ provider, key })
        saveLink.run({ meaningId: meaning.id, wordId: word.id })
      }
    })
  }

  async saveForms(added: StoredForm[]): Promise<void> {
    const saveForm = this.db
      .insert(forms)
      .values({
        wordId: sql.placeholder('wordId'),
        spelling: sql.placeholder('spelling'),
        plain: sql.placeholder('plain'),
        provider: sql.placeholder('provider'),
      })
      .onConflictDoNothing()
      .prepare()
    const findWord = this.prepareFindWord()

    this.db.transaction(() => {
      for (const { language, spelling, base, provider } of added) {
        const word = findWord.get({ language, spelling: base })
        if (word) {
          saveForm.run({ wordId: word.id, spelling, plain: toPlain(spelling), provider })
        }
      }
    })
  }

  private prepareFindWord() {
    return this.db
      .select({ id: words.id })
      .from(words)
      .where(
        and(
          eq(words.language, sql.placeholder('language')),
          eq(words.spelling, sql.placeholder('spelling')),
        ),
      )
      .prepare()
  }

  async listLinks(language: string): Promise<StoredLink[]> {
    return this.db
      .select({
        language: words.language,
        spelling: words.spelling,
        provider: meanings.provider,
        meaning: meanings.key,
      })
      .from(words)
      .innerJoin(links, eq(links.wordId, words.id))
      .innerJoin(meanings, eq(meanings.id, links.meaningId))
      .where(eq(words.language, language))
      .orderBy(words.spelling, meanings.provider, meanings.key)
      .all()
  }

  async listForms(language: string): Promise<StoredForm[]> {
    return this.db
      .select({
        language: words.language,
        base: words.spelling,
        spelling: forms.spelling,
        provider: forms.provider,
      })
      .from(words)
      .innerJoin(forms, eq(forms.wordId, words.id))
      .where(eq(words.language, language))
      .orderBy(words.spelling, forms.spelling)
      .all()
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
    return this.db
      .select({ id: words.id })
      .from(forms)
      .innerJoin(words, eq(words.id, forms.wordId))
      .where(and(eq(forms.spelling, form), eq(words.language, language)))
      .all()
      .map((word) => word.id)
  }

  async findPlainBaseWords(language: string, plain: string): Promise<number[]> {
    return this.db
      .select({ id: words.id })
      .from(forms)
      .innerJoin(words, eq(words.id, forms.wordId))
      .where(and(eq(forms.plain, plain), eq(words.language, language)))
      .all()
      .map((word) => word.id)
  }

  async listBases(language: string, form: string): Promise<string[]> {
    return this.db
      .selectDistinct({ spelling: words.spelling })
      .from(forms)
      .innerJoin(words, eq(words.id, forms.wordId))
      .where(and(eq(forms.plain, toPlain(form)), eq(words.language, language)))
      .all()
      .map((word) => word.spelling)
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
