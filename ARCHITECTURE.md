# Architecture

word-graph answers one question: **what is this word in another language?** Give it the French `animé`, ask
for English, and it returns `animated`, `lively`, `bustling` and others, best first. Any website or app can
ask it over the web.

Public dictionaries say what each word means. Two words that share a meaning translate each other, so
word-graph links them. It works out all links in advance, and a request only reads them.

```mermaid
flowchart LR
  Sources --> F[Text files] --> M[Meaning graph] --> D[(Database)]
  D --> W[Word graph] --> Server
```

## Sources

Dictionaries and lists of word forms from other projects. A form is a changed shape of a word, such as
`libros` for `libro`. The code that reads a source is its provider, and only the provider knows the source's
address and file format.

## Text Files

The words from the sources, cleaned, sorted and kept in git. The database is built from these files alone,
so it can be deleted and built again. The same files always give the same database.

## Meaning Graph

Links each word to the words that share a meaning with it, and scores each link, higher for a better answer.
It runs only while the database is built.

A meaning that few words have adds more to the score. The score of word $b$, of language $L$, as an answer
for word $a$ is:

$$
s(a, b) = \sum_{m} \frac{n_m}{\sqrt{k_m}}
$$

- $m$ is a meaning that $a$ and $b$ share.
- $n_m$ is the number of dictionary entries for that meaning.
- $k_m$ is the number of words of language $L$ with that meaning, not counting $a$.

Then words of third languages vote, to move better answers up. The French `livre` means both book and pound.
When Arabic words are wanted, the English `book` has only one of those meanings, so it votes for the Arabic
words for a book and not for those for a pound.

The voters $V$ are the five words closest to $a$ from languages other than its own and $L$. A closer voter
counts more. Closeness, $c(a, v)$, is $s(a, v)$ with $k_m$ counting words of all languages. The new score
$s'$ is:

$$
s'(a, b) = s(a, b) + 2 \sum_{v \in V} \frac{c(a, v)}{\sum_{u \in V} c(a, u)} \cdot \frac{s(v, b)}{\max_x s(v, x)}
$$

Here $u$ goes through the voters, and $x$ through the words of $L$ linked to $v$.

If two languages share no meaning anywhere in the data, the three words closest to $a$, from any language,
stand in for it, and the answers get lower scores.

## Database

One SQLite file with the words, their forms and the links, best first. It holds no meanings, because a
request does not need them. Only the storage code knows that it is SQLite.

## Word Graph

Finds the word in the database and reads its links. It tries the word as written, then its base word
(`libro` for `libros`), and then both again without accents and capitals. It stops at the first of these
with an answer in the wanted language.

It also says how likely the first answer is to be right, from 0 to 1. It compares the best score $s_1$ with
the second best $s_2$, which is 0 if there is only one answer:

$$
\text{confidence} = 1 - \left( \frac{s_2 + 1}{s_1 + s_2 + 1} \right)^2
$$

## Server

Checks each request and asks the word graph. The API, at `/v1/words`, answers with JSON, and the page at `/`
is for trying words in a browser. API answers are cached for a day,
and errors are never cached. The server does not link or score words.

## Performance

The import links 480,000 words and writes 3.2 million links. Its first version took 1.7 GB of memory. To see
what was possible, the same work was written in Rust, which took 5 seconds. Most of what made the Rust version
fast did not need Rust, so the import does it too:

| Change                                                                     | Time | Memory |
| -------------------------------------------------------------------------- | ---- | ------ |
| Words and meanings are numbers in long arrays, and files are read in parts | 44 s | 608 MB |
| Every word adds up in the same arrays, and nothing is looked up twice      | 30 s | 407 MB |
| Links are written a hundred at a time, without a journal                   | 19 s | 419 MB |
| The words of a language lie together, and indexes are made last            | 18 s | 378 MB |

The finished graph needs about 75 MB. The rest is garbage that JavaScript has not cleaned up yet, and the build
command limits how much of it can collect.

Several threads were tried in Rust and saved less than a second, because SQLite takes one writer and the
others wait for it. The import therefore uses one thread.

All versions gave the same words, links and forms. That comparison is how to check the next change.
