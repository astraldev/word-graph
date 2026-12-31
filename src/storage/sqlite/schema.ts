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

export const meanings = sqliteTable(
  'meanings',
  {
    id: integer('id').primaryKey(),
    provider: text('provider').notNull(),
    /** Identifies the meaning within its provider. */
    key: text('key').notNull(),
  },
  (table) => [unique().on(table.provider, table.key)],
)

/**
 * Which words have which meaning. The migration adds `WITHOUT ROWID` to this table and to `forms`, which
 * drizzle cannot express. It saves a second copy of each row.
 */
export const links = sqliteTable(
  'links',
  {
    meaningId: integer('meaning_id')
      .notNull()
      .references(() => meanings.id),
    wordId: integer('word_id')
      .notNull()
      .references(() => words.id),
  },
  (table) => [
    primaryKey({ columns: [table.meaningId, table.wordId] }),
    index('links_word').on(table.wordId),
  ],
)

/** The forms of a word that differ from it, such as `libros` for `libro`. */
export const forms = sqliteTable(
  'forms',
  {
    /** The base word. */
    wordId: integer('word_id')
      .notNull()
      .references(() => words.id),
    spelling: text('spelling').notNull(),
    /** The spelling without accents and capitals. */
    plain: text('plain').notNull(),
    /** The first provider that listed it. */
    provider: text('provider').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.wordId, table.spelling] }),
    index('forms_spelling').on(table.spelling),
    index('forms_plain').on(table.plain),
  ],
)
