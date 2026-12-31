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

Browsers get a page at the same address. The search page is at `/`.

## Add a source of words

Write a class in `src/providers/words` that implements `WordProvider`, or one in `src/providers/forms` that
implements `FormProvider`. Then add it to `src/providers.ts`.

## Credits

- [WikDict](https://www.wikdict.com), made from Wiktionary, CC BY-SA
- [Open Multilingual Wordnet](https://github.com/omwn/omw-data), with a license for each language
- [UniMorph](https://unimorph.github.io), made from Wiktionary, CC BY-SA
- [Lemmatization lists](https://github.com/michmech/lemmatization-lists), Open Database License
- [PanLex](https://panlex.org), CC0, from [this copy](https://huggingface.co/datasets/cointegrated/panlex-meanings)
