import { index, integer, primaryKey, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'

export const words = sqliteTable(
  'words',
  {
    id: integer('id').primaryKey(),
    language: text('language').notNull(),
    spelling: text('spelling').notNull(),
    /** The spelling without accents and capitals. */
    plain: text('plain').notNull(),
  },
  (table) => [
    unique().on(table.language, table.spelling),
    index('words_plain').on(table.language, table.plain),
  ],
)

/**
 * Leads from each word to the words that mean the same, best first in each language.
 *
 * The migration adds `WITHOUT ROWID` to this table and to `forms`, which drizzle cannot express. The
 * rows then lie in the order of their key, so all answers to a question are read in one go.
 */
export const edges = sqliteTable(
  'edges',
  {
    wordId: integer('word_id')
      .notNull()
      .references(() => words.id),
    /** Language of the other word. */
    language: text('language').notNull(),
    /** Place among the answers in this language, from 0. */
    place: integer('place').notNull(),
    otherId: integer('other_id')
      .notNull()
      .references(() => words.id),
    /** The score in thousandths. */
    score: integer('score').notNull(),
    /** The providers that link the two words, one bit for each `providers.bit`. */
    providers: integer('providers').notNull(),
  },
  (table) => [primaryKey({ columns: [table.wordId, table.language, table.place] })],
)

export const providers = sqliteTable('providers', {
  bit: integer('bit').primaryKey(),
  name: text('name').notNull(),
})

/** The forms of a word that differ from it, such as `libros` for `libro`. */
export const forms = sqliteTable(
  'forms',
  {
    /** The spelling without accents and capitals. */
    plain: text('plain').notNull(),
    /** The base word. */
    wordId: integer('word_id')
      .notNull()
      .references(() => words.id),
    spelling: text('spelling').notNull(),
  },
  (table) => [primaryKey({ columns: [table.plain, table.wordId, table.spelling] })],
)
