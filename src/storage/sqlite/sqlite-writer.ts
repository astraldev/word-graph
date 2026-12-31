import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import Database from 'better-sqlite3'
import { and, eq, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { getTableConfig } from 'drizzle-orm/sqlite-core'

import type { WordForm } from '#src/core/contracts/form-provider.ts'
import type { LinkedWords, WordWriter } from '#src/core/contracts/word-writer.ts'
import { toPlain } from '#src/core/spelling.ts'

import { BulkInsert } from './bulk-insert.ts'
import { edges, forms, providers, words } from './schema.ts'

/**
 * Fills a new SQLite file. Most of its work is writing millions of rows, so it does that in bulk and leaves
 * the rest to Drizzle.
 */
export class SqliteWriter implements WordWriter {
  private readonly file: Database.Database
  private readonly db: BetterSQLite3Database

  private constructor(file: Database.Database) {
    this.file = file
    this.db = drizzle(file)
  }

  static create(path: string): SqliteWriter {
    mkdirSync(dirname(path), { recursive: true })
    const file = new Database(path)
    // These protect a database when a program stops halfway. This file is new, and a build that stops throws
    // it away. The foreign keys are right too, because both sides of each come from the same list of words.
    file.pragma('journal_mode = OFF')
    file.pragma('synchronous = OFF')
    file.pragma('foreign_keys = OFF')

    const writer = new SqliteWriter(file)
    migrate(writer.db, {
      migrationsFolder: fileURLToPath(new URL('migrations', import.meta.url)),
    })
    return writer
  }

  /** Save the words with all links between them. */
  saveWords(linked: LinkedWords): void {
    const newWords = new BulkInsert(this.file, words)
    const newEdges = new BulkInsert(this.file, edges)

    this.db.transaction((tx) => {
      for (const [index, name] of linked.providers.entries()) {
        tx.insert(providers)
          .values({ bit: 1 << index, name })
          .run()
      }
      this.withoutIndexes(words, () => {
        for (const [id, { language, spelling }] of linked.words.entries()) {
          newWords.add(id, language, spelling, toPlain(spelling))
        }
        newWords.finish()
      })

      // The links are worked out here, a word at a time, so that they are never in memory together.
      for (const wordId of linked.words.keys()) {
        for (const [index, list] of linked.linkWord(wordId).entries()) {
          for (const [place, edge] of list.entries()) {
            const score = Math.round(edge.score * 1000)
            newEdges.add(
              wordId,
              linked.languages[index]!,
              place,
              edge.to,
              score,
              edge.providers,
            )
          }
        }
      }
      newEdges.finish()
    })
  }

  /** Save the forms of a language, after its words. */
  saveForms(language: string, added: WordForm[]): void {
    const newForms = new BulkInsert(this.file, forms)
    const findWord = this.db
      .select({ id: words.id })
      .from(words)
      .where(and(eq(words.language, language), eq(words.spelling, sql.placeholder('base'))))
      .prepare()

    this.db.transaction(() => {
      for (const [base, group] of Map.groupBy(added, (form) => form.base)) {
        const word = findWord.get({ base })
        if (!word) {
          throw new Error(`The forms of "${base}" have no word in "${language}"`)
        }
        for (const { spelling } of group) {
          newForms.add(toPlain(spelling), word.id, spelling)
        }
      }
      newForms.finish()
    })
  }

  /**
   * Add rows to a table while it has no indexes, and make the indexes afterwards. Sorting all rows once is
   * faster than finding the right place in an index for each row.
   */
  private withoutIndexes(table: SQLiteTable, change: () => void): void {
    const { name } = getTableConfig(table)
    const indexes = this.file
      .prepare<[string], { name: string; sql: string }>(
        `SELECT name, sql FROM sqlite_schema WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL`,
      )
      .all(name)

    for (const index of indexes) {
      this.file.exec(`DROP INDEX "${index.name}"`)
    }
    change()
    for (const index of indexes) {
      this.file.exec(index.sql)
    }
  }

  close(): void {
    this.file.close()
  }
}
