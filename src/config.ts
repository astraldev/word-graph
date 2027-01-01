/** Folder of the text files with all words. */
export const wordsFolder = 'data'

/** Path of the database, which `pnpm build-database` makes and the server reads. */
export const databasePath = process.env.DATABASE_PATH ?? 'data/words.sqlite'

/** The Rust word analyser that `make-map --analyser` runs to find base words. */
export const analyserConfig = {
  manifest: 'crates/word-analyser/Cargo.toml',
  binary: 'bases',
}
