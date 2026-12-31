# word-graph

A public API that finds words of another language with the same meaning. [ARCHITECTURE.md](./ARCHITECTURE.md)
explains how it works. Read it before changing how words are linked, scored, stored or looked up.

## Commands

Use Node 26 and pnpm.

| Command                | What it does                                              | Cost                               |
| ---------------------- | --------------------------------------------------------- | ---------------------------------- |
| `pnpm build-database`  | Builds `data/words.sqlite` from the text files            | About 20 seconds, 0.4 GB of memory |
| `pnpm add-language de` | Downloads a language, updates the text files, builds      | Minutes, hundreds of megabytes     |
| `pnpm dev`             | Starts the server. It needs the database                  |                                    |
| `pnpm test`            | Runs the tests on a few made-up words, without a download | Seconds                            |
| `pnpm bench`           | Fails when a part is a quarter slower than its baseline   | About 45 seconds                   |
| `pnpm bench:baseline`  | Stores the current speed as the baseline                  | About 45 seconds                   |

GitHub runs the checks, the tests and a real build on every push and pull request. It does not run the benchmarks,
because its computers differ from the one that made the baseline.

Run one heavy command at a time, and give a check of your own a time limit. The owner's computer has other
work to do.

## Before a change

1. Find the part in ARCHITECTURE.md that owns the data. New data gets one owner, and no other part keeps a
   copy.
2. Ask whether the work can be done before anyone asks a question. If so, it belongs in the import and not
   in a request.
3. After a change to linking or scoring, build the database and compare the answers of common words with the
   old ones. The tests use too few words to show a loss in quality.
4. After an optimization, run `pnpm bench`. Move the baseline only when a part got faster.

## Generated files

Change what makes them, never the file.

- `data/**/*.tsv` comes from `pnpm add-language`.
- `data/words.sqlite` comes from `pnpm build-database` and is not in git.
- `public/main.css` comes from `uno.config.ts` and `styles/base.css`.
- `.claude/skills` comes from GitHub, as `skills-lock.json` says. `pnpx skills update` renews it.

## Traps

- **Schema:** the database is always built from nothing, so there is one migration. After a change to
  `schema.ts`, delete the old migration and run `pnpm migrations`. Then add `WITHOUT ROWID` to `edges` and
  `forms` by hand, because Drizzle cannot write it.
- **Languages:** the server reads the list once. Restart it after the database is replaced.
- **Cache:** `defineCachedHandler` hides the query from the handler unless `allowQuery` is set. Without it,
  every word gets the answer of the first one.
- **Page:** `server/index.html` is Nitro's renderer template, and Nitro compiles it. `{{ value }}` escapes
  what people typed, and `{{{ value }}}` does not. The formatter breaks the code inside, so it skips the file.
- **Unknown addresses:** the page answers every address without a route. An API route for them keeps
  `/v1` in JSON.
- **PanLex:** English is left out because its file has 786 MB.
- **Large lists:** a language can have 700,000 forms. `list.push(...forms)` then exceeds the call stack.

## Conventions

- A source folder has about five files at most. After that, group them by job.
- Tests find page elements by `data-value` and `data-view`, never by the HTML around them.
- Tests of an API version go in `tests/integration/<version>`.
- An error has the same shape everywhere: `code`, `param` and `message`.
- Later work is in [TODO.md](./TODO.md). Add to it when the owner postpones something.
