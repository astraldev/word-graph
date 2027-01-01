---
name: word-analyser
description: How the Rust word analyser in crates/word-analyser finds base words with rules instead of lists of forms, how it was tuned and scored, and what it misses. Use before changing its rules or exceptions, adding a language to it, scoring it, or using it from make-map.
---

# Word analyser

`crates/word-analyser` finds the base word of a form, such as `deviner` for `devinait`, with rules for
endings and a short list of irregular words for each language, instead of a list of every form. It knows
English, French and Spanish. The owner asked for it in Rust, as an experiment on whether rules can
replace the lists of forms.

- `languages/<code>/rules.txt` and `exceptions.txt` hold everything about a language. `src/language.rs`
  explains their format.
- `analyse(word, language, known_in)` returns candidates, best first. `known_in` says in how many of
  word-graph's word lists a candidate is, so a word that more lists have goes first, as `tête` before `têt`.
- `bin/bases` answers a list of words as JSON, for `make-map --analyser`. `bin/score` scores a set.

## Score it

```bash
cargo run --release --bin score -- --lang fr --set sets/fr-train.json --words ../../data --misses
```

A set has rows of `word`, `count` and `base`, the headwords that the word should reach, empty when it has
none. The score counts the right word first, the right word anywhere, a wrong answer, no answer, and
answers to words without a base.

## The sets

The words of lantice's stories that have no entry of their own in word-graph were split in two halves for
each language, at random with seed 42. The rules were written against the halves in `sets`. The other
halves were kept away from the session that wrote the rules, to score it, and they are lost now, so new
held-back words have to be made the same way before a score can be trusted.

| Language | Training set, right first | Held back, right first |
| --- | --- | --- |
| French | 379 of 382, 99.2% | 373 of 380, 98.2% |
| Spanish | 391 of 395, 99.0% | 374 of 393, 95.2% |
| English | 424 of 425, 99.8% | 404 of 406, 99.5% |

Tune only against the training sets. A training score is high because the rules were written for it.

## What it misses

- Hyphenated words, which a caller should split first, and diminutives such as `plantitas`.
- The `œ` and `oe` spellings, the French reflexive `s'`, and Spanish plurals that lose an accent, such as
  `jóvenes`.
- English `-nged` verbs, where `lunged` can be `lung` or `lunge` and only the list counts decide. It does
  not return the joined word of `don't` or `I'm`, only the word before it.
- It proposes a base for words that are headwords themselves, such as `char` for `chat`. make-map adds that
  base beside the word, which can bring wrong answers. See the `lantice-links` skill.
