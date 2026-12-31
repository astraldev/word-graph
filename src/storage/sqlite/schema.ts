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

/** Which words have which meaning. */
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
