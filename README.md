# word-graph

An API that finds words with the same meaning in another language. Ask for `animé` in English and it
answers with `animated`, `bustling`, `lively` and others, best match first.

## Run it

You need Node 26 and pnpm.

```bash
pnpm install
pnpm add-language ar en es fr
pnpm dev
```

`pnpm add-language` downloads the words and saves them in `data/words.sqlite`. Each language
needs up to three files, the largest around 25 MB, so most of the wait is the download.

## Look up a word

```http
GET /v1/words?word=animé&from=fr&to=en
```

This answer is shortened to five words:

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

All three parameters are required.

| Parameter | Accepts                                                                        |
| --------- | ------------------------------------------------------------------------------ |
| `word`    | One word, no longer than the longest word stored for its language              |
| `from`    | The language of the word, from `GET /v1/languages`                             |
| `to`      | The language to find words in. The same language as `from` gives similar words |

`match` is `plain` when the word was found without its accents or capitals, and `null` when it was not
found. Only base words are stored, so `libro` has an answer and `libros` has none.

`confidence` is how likely the first word is right, from 0 to 1. It was measured on common words, so
treat it as a guide. A word that was not found gives an empty list and a confidence of 0.

A request with a wrong, missing, repeated or unknown parameter gets status 400:

```json
{
  "error": {
    "code": "invalid_parameter",
    "param": "to",
    "message": "Use one of: ar, en, es, fr"
  }
}
```

## Pages

Open `/` to look up a word in the browser. `/v1/words` answers with a page when the request accepts
`text/html`, as browsers do, and with JSON otherwise. To see the JSON, use a tool such as curl:

```bash
curl -G localhost:3000/v1/words --data-urlencode word=animé -d from=fr -d to=en
```

The templates are in `server/templates`. Write values as `{{ value }}`, which escapes them.

They are styled with UnoCSS. Colors are in `styles/base.css`, and a style with a name, such as `field` or
`button`, is in `uno.config.ts`. Nitro writes `public/main.css` from them, so do not edit that file.

## Add a language

```bash
pnpm add-language de
```

Restart the server afterwards. It reads the list of languages once, when it starts.

## Add a source of words

1. Write a class in `src/providers` that implements `WordProvider`. It says which words have which
   meaning, and leaves cleaning and saving to the rest of the app.
2. Add it to the list in `src/providers.ts`.

## How it works

A meaning belongs to no language. Words of any language link to it, and words that share a meaning
translate each other. This keeps the `bank` of a river apart from the `bank` that holds money.

The answers with the most shared meanings come first. When the first two are close, the closest
words of other languages decide: `livre` and `book` both lead to كتاب, so it comes before the Arabic word for the pound.

Two languages that come from different sources share no meanings. The lookup then goes through the
three closest words of any language, which is less exact.

| Folder               | Holds                                                                           |
| -------------------- | ------------------------------------------------------------------------------- |
| `src/core`           | The lookup, the order of the answers, and the contracts for sources and storage |
| `src/providers`      | One class for each source of words                                              |
| `src/storage/sqlite` | The tables and queries                                                          |
| `server`             | The routes, the checks on their parameters, and the page templates              |

After a change to `src/storage/sqlite/schema.ts`, run `pnpm migrations`.

## Credits

The words come from [WikDict](https://www.wikdict.com), made from Wiktionary under CC BY-SA, and from
[Open Multilingual Wordnet](https://github.com/omwn/omw-data), where each language has a license of its
own. Read those licenses before you publish the data.
