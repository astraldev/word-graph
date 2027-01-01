# Results of January 2027

## Runs

| Run | Made with |
| --- | --- |
| `main` | word-graph main (cfd59ce): lists of forms, the first step with an answer wins |
| `analyser` | exp/analyser-links at 67af175: `make-map --analyser`, the analyser's best base word beside the word itself |
| `ranking` | the analyser with c35490d: `findInText` keeps the order of the answers |
| `irregulars` | the analyser with 348ddb3: Spanish forms of poder, ver, oír, reír and oler |
| `ranking-irregulars` | both, as exp/analyser-links at 348ddb3 |

The fixes run on top of these in `scripts/measure.ts`:

- **Small words:** a closed-class English word, such as `one`, `it` or `her`, may link to one of lantice's
  stop words when the word ranks it first or second, and to a word elided in front of another, such as
  the `J'` of `J'aimerais`.
- **Pronouns:** a pronoun without a link takes the link of one of the next two words.
- **Particles:** `up`, `down`, `back` and others take the link of the closest linked word up to three
  words before, skipping object pronouns.
- **Ranking:** the first answer of the list that the sentence has, instead of the first word of the
  sentence that the list has.

## English words linked

| Run | French | French, no names | Spanish | Spanish, no names |
| --- | --- | --- | --- | --- |
| main | 70.6% | 71.3% | 65.6% | 66.0% |
| analyser | 80.8% | 81.7% | 73.7% | 74.4% |
| + small words | 83.0% | 84.0% | 75.6% | 76.4% |
| + pronouns | 81.8% | 82.7% | 79.9% | 80.9% |
| + particles | 81.8% | 82.7% | 74.6% | 75.4% |
| + ranking | 80.8% | 81.7% | 73.7% | 74.4% |
| + irregulars | 80.8% | 81.7% | 74.1% | 74.8% |
| + ranking and irregulars | 80.8% | 81.7% | 74.1% | 74.8% |
| all four | 84.5% | 85.5% | 82.6% | 83.7% |

French has 5,882 English words without names, and Spanish 5,849. From main to the analyser, French gained
662 links, lost 31 and changed 80. Spanish gained 568, lost 73 and changed 76, most of the losses
`can → puedo`, which the irregulars bring back. Ranking changes about 250 links in each language and adds
none.

## Judged samples

The analyser against main: 40 pairs a language from all new and changed pairs, seed 42. Each fix against
the analyser: 10 new and 8 changed links, one shared seed of 7.

| Sample | French | Spanish |
| --- | --- | --- |
| analyser | 26 of 40 | 32 of 40 |
| small words | 9 of 18, 1 of 8 changed | 7 of 18, 1 of 8 changed |
| pronouns | 3 of 10 | 5 of 10 |
| particles | 3 of 10 | 6 of 10 |
| ranking | 7 of 8 | 6 of 8 |
| irregulars | none | 11 of 12 |
| ranking and irregulars | 8 of 8 | 14 of 18 |

## Still unlinked with all four

French leaves 853 words, 206 of them small words. Spanish leaves 951, 257 of them small words. The rest is
a long tail:

- **lantice's stop words:** `un une le la en à` in French. word-graph pairs `one` and `un`, but the target
  side drops them.
- **Elided words:** `J'`, `l'` and `c'` are not tokens, so `I`, `it` and `her` have no word of their own.
- **Phrases:** `next day` is `lendemain`, `is reading` is `lit`, `asks for` is `demande`.
- **Hyphenated words:** `jour-là`, `dit-il`. The analyser answers nothing for them. feat/link-coverage has a
  split of hyphenated words.
- **Diminutives:** `Gatito` for little cat.
- **Pronouns that the verb carries** in Spanish, which the pronouns fix links often to the wrong verb.

## Weak points of ranking

- One English word used twice in a sentence gets the same target both times.
- The base word's answers add to the word's own, and can pass them: `waiter` links to `esperar` through
  `wait`. The analyser also proposes a base for words that are
  headwords themselves, such as `char` for `chat`.
