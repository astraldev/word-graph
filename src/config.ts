/** Path of the database, which `pnpm add-language` fills and the server reads. */
export const databasePath = process.env.DATABASE_PATH ?? 'data/words.sqlite'
