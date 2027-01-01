# Later

## Storage

- Pack the links of each word into one value. Measured: 71 MB for 153 MB, with the same answers.
- Store word forms as patterns, such as the endings of `chanter`. Estimated: 1.2 MB for 31 MB. The time
  to find a base word is not measured.
- Read through the database of Nitro, so that a move to D1 is a change in the config.
- Tell Nitro's db0 that its SQLite connector cannot open a file for reading only, and creates a missing one.

## Words

- Arabic joins small words onto others, such as `ال` and `و`. Lantice's stories find only 28% of them.
- Only WordNet links Arabic to English, so 35% of the Arabic words in lantice's stories reach English, and 19%
  of their English words get a link. WikDict has no Arabic file. PanLex has entries for 61% of the Arabic
  words, but its English file is left out. Splitting the joined small words first raises 35% to 49%. An
  English PanLex file cut down to the meanings that other languages use would be smaller, by an amount not
  measured, and with the split raises 35% to 78%.
- A word with an entry of its own hides its base word. `chaussures` has an entry for `spikes`, so the search
  never reaches `chaussure` and never finds `shoes`. Lantice's French stories link 70% of their English words.
  Base words on both sides raise a rough estimate from WikDict alone to 83%.
- `findInText` reads one word at a time, so a meaning of several words, such as `pick up` for `ramasser`,
  never matches. Reading two or three words, with one gap for `pick everything up`, raises lantice's French
  stories from 70% to 72%.
- Words joined by hyphens find nothing, such as `dit-il`, `demande-t-elle`, `est-ce` and `soir-là`. With base
  words, the graph knows 97% of the words in lantice's French stories, and most of the rest are these and
  plurals such as `yeux` and `œufs`.
- Return related words, such as the other forms of a word.
- Choose the meaning from a sentence, as the `context` parameter was meant to.

## Deployment

- Run a build once, then choose between a VPS and D1.
- Ask PanLex why its license page names another license than CC0. `data/LICENSE.md` explains the difference.

## Icon

- Two or more W shapes, some turned by 90 and -90 degrees, linked across each other.
