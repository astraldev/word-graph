import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'

import type { WordForm } from '#src/core/contracts/form-provider.ts'
import type { LinkedWords, WordWriter } from '#src/core/contracts/word-writer.ts'
import { toPlain } from '#src/core/spelling.ts'

import { edges, forms, providers, words } from './schema.ts'

/** Fills a new SQLite file with the linked. */
export class SqliteWriter implements WordWriter {
  private readonly file: Database.Database
  private readonly db: BetterSQLite3Database

  private constructor(file: Database.Database) {
    this.file = file
    this.db = drizzle(file)
  }

  static create(path: string): SqliteWriter {
    mkdirSync(dirname(path), { recursive: true })
    const writer = new SqliteWriter(new Database(path))
    migrate(writer.db, {
      migrationsFolder: fileURLToPath(new URL('migrations', import.meta.url)),
    })
    return writer
  }

  /** Save the words with all links between them. */
  saveWords(linked: LinkedWords): void {
    const saveWord = this.db
      .insert(words)
      .values({
        id: sql.placeholder('id'),
        language: sql.placeholder('language'),
        spelling: sql.placeholder('spelling'),
        plain: sql.placeholder('plain'),
      })
      .prepare()
    const saveEdge = this.db
      .insert(edges)
      .values({
        wordId: sql.placeholder('wordId'),
        language: sql.placeholder('language'),
        place: sql.placeholder('place'),
        otherId: sql.placeholder('otherId'),
        score: sql.placeholder('score'),
        providers: sql.placeholder('providers'),
      })
      .prepare()

    this.db.transaction((tx) => {
      for (const [index, name] of linked.providers.entries()) {
        tx.insert(providers)
          .values({ bit: 1 << index, name })
          .run()
      }
      for (const [id, { language, spelling }] of linked.words.entries()) {
        saveWord.run({ id, language, spelling, plain: toPlain(spelling) })
      }
      for (const wordId of linked.words.keys()) {
        for (const language of linked.languages) {
          for (const [place, edge] of linked.listEdges(wordId, language).entries()) {
            saveEdge.run({
              wordId,
              language,
              place,
              otherId: edge.to,
              score: Math.round(edge.score * 1000),
              providers: edge.providers,
            })
          }
        }
      }
    })
  }

  /** Save the forms of a language, after its words. */
  saveForms(language: string, added: WordForm[]): void {
    const saveForm = this.db
      .insert(forms)
      .values({
        plain: sql.placeholder('plain'),
        wordId: sql.placeholder('wordId'),
        spelling: sql.placeholder('spelling'),
      })
      .prepare()

    const findWord = this.db
      .select({ id: words.id })
      .from(words)
      .where(and(eq(words.language, language), eq(words.spelling, sql.placeholder('base'))))
      .prepare()

    this.db.transaction(() => {
      for (const { spelling, base } of added) {
        const wordId = findWord.get({ base })?.id
        saveForm.run({ plain: toPlain(spelling), wordId, spelling })
      }
    })
  }

  close(): void {
    this.file.close()
  }
}
