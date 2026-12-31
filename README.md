# word-graph

An API that finds words with the same meaning in another language, best match first.

## Run it

You need Node 26 and pnpm.

```bash
pnpm install
pnpm build-database
pnpm dev
```

The words are in `data`, in a folder for each language, with one text file for each source of words and
of forms. `build-database` makes `data/words.sqlite` from them, without a download.

## Add a language

```bash
pnpm add-language de
```

This downloads the words, updates the text files and builds the database again. Then restart the server.

## Look up a word

```http
GET /v1/words?word=animé&from=fr&to=en
```

```json
{
  "words": ["animate", "anime", "animated", "bustling", "lively"],
  "meta": {
    "word": "animé",
    "from": "fr",
    "to": "en",
    "count": 5,
    "match": "exact",
    "confidence": 0.77,
    "sources": ["wikdict", "wordnet"]
  }
}
```

- `word` is a single word, such as `libro` or `libros`. Answers are base words.
- `from` and `to` are codes from `GET /v1/languages`. Use the same code twice for similar words.
- `match` is `exact`, `form` when the word is a form of the one that was found, `plain` when it was
  found without its accents or capitals, and `null` when it was not found.
- `confidence` is how likely the first word is right, from 0 to 1.

`/` is a page to look up words. A browser that opens the address above is sent there.

## Look up many words at once

```bash
pnpm make-map --from fr --to en --input words.tsv --output fr-en.json
```

This needs no server. The input has one word on each line, and can have a tab and a text after it. With a
text, only the words of that text that translate the word are kept:

```text
animé	Marie is seated at the bustling terrace of a café.
```

```json
{ "animé": ["bustling"] }
```

## Add a source of words

Write a class in `src/providers/words` that implements `WordProvider`, or one in `src/providers/forms` that
implements `FormProvider`. Then add it to `src/providers.ts`.

## Check the speed

```bash
pnpm bench
```

This measures every part and fails when one is more than a quarter slower than its baseline in
`tests/benchmarks/baseline.yaml`. After an optimization, move the baseline with `pnpm bench:baseline` and commit it.
The numbers depend on the computer, so record and compare them on the same one.

## Thanks

The words come from WikDict, Open Multilingual Wordnet, PanLex, UniMorph and the Lemmatization lists. Without
them, there would be nothing to link. [data/LICENSE.md](./data/LICENSE.md) names the people behind them and the license of each.

Ekure Edem designed and directed word-graph, and wrote it together with [Claude](https://claude.com/claude-code), an AI
assistant by Anthropic.

## License

The API is free to use. The code and documents are under the [Apache License 2.0](./LICENSE). You can use and change
them, also in a closed product, as long as you:

- keep the license and the [notice](./NOTICE), which credit word-graph
- say which files you changed
- use a name and a logo of your own, because the license gives no right to those of word-graph

If you run it as a service, a visible "Based on word-graph" with a link is welcome.

The words have [their own licenses](./data/LICENSE.md). Some of them ask you to share changed word lists under the same
license.
