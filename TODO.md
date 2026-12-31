# Later

## Storage

- Pack the links of each word into one value. Measured: 71 MB for 153 MB, with the same answers.
- Store word forms as patterns, such as the endings of `chanter`. Estimated: 1.2 MB for 31 MB. The time
  to find a base word is not measured.
- Read through the database of Nitro, so that a move to D1 is a change in the config.
- Tell Nitro's db0 that its SQLite connector cannot open a file for reading only, and creates a missing one.

## Words

- Arabic joins small words onto others, such as `ال` and `و`. Lantice's stories find only 28% of them.
- Return related words, such as the other forms of a word.
- Choose the meaning from a sentence, as the `context` parameter was meant to.

## Deployment

- Run a build once, then choose between a VPS and D1.
- Ask PanLex why its license page names another license than CC0. `data/LICENSE.md` explains the difference.

## Icon

- Two or more W shapes, some turned by 90 and -90 degrees, linked across each other.
