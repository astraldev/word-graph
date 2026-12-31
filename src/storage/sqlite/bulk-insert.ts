import type Database from 'better-sqlite3'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { getTableConfig } from 'drizzle-orm/sqlite-core'

type Value = string | number

const rowsAtOnce = 100

/**
 * Inserts rows into a table, a hundred with each statement. For the links, one at a time through Drizzle took
 * 7.7 seconds, and this takes 2.4. The columns still come from the Drizzle schema, so they cannot differ from it.
 */
export class BulkInsert {
  private readonly file: Database.Database
  private readonly table: SQLiteTable
  private readonly insertMany: Database.Statement
  /** The values of the rows that wait, one row after another. */
  private waiting: Value[] = []

  constructor(file: Database.Database, table: SQLiteTable) {
    this.file = file
    this.table = table
    this.insertMany = this.prepare(rowsAtOnce)
  }

  /** Add a row, with its values in the order of the columns in the schema. */
  add(...row: Value[]): void {
    this.waiting.push(...row)
    if (this.waiting.length === rowsAtOnce * row.length) {
      this.insertMany.run(this.waiting)
      this.waiting = []
    }
  }

  /** Insert the rows that still wait. */
  finish(): void {
    const { columns } = getTableConfig(this.table)
    if (this.waiting.length > 0) {
      this.prepare(this.waiting.length / columns.length).run(this.waiting)
      this.waiting = []
    }
  }

  private prepare(rowCount: number): Database.Statement {
    const { name, columns } = getTableConfig(this.table)
    const names = columns.map((column) => `"${column.name}"`)
    const row = `(${columns.map(() => '?').join()})`
    return this.file.prepare(
      `INSERT INTO "${name}" (${names.join()}) VALUES ${Array(rowCount).fill(row).join()}`,
    )
  }
}
