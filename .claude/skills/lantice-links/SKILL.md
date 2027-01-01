---
name: lantice-links
description: How to measure and check the English word links that lantice builds from word-graph, with the runs, numbers and judged samples of January 2027. Use before changing how word-graph finds base words or orders the words of a text, before changing lantice's linking step, and when asked how many of lantice's words link or why a word does not.
---

# Lantice links

[lantice](https://github.com/astraldev/lantice) has stories in English with a translation. Its
`scripts/word-links.ts` asks this checkout, through `pnpm make-map`, which word of each translated sentence
translates each English word, in both directions, and keeps the pairs both directions agree on. Its
`LinkedWords` then links each English word of a story to the first word of the sentence in that list.

The measure is the share of English words of the French and Spanish stories that get a link. It leaves out
`a an the of to in at and`, as lantice does, and names, which are capitalised words that do not start a
sentence, other than `I`. Links pinned by hand in lantice do not count.

## Run it again

1. Put lantice next to this checkout and run `pnpm install` and `pnpm build-database` here. lantice needs
   no install: the scripts link this project's `node_modules` for the four packages that it uses.
2. `scripts/run-links.sh <lantice> <out> [--analyser]` writes one run. Without `--analyser`, make-map uses
   the lists of forms.
3. `node scripts/measure.ts --lantice <lantice> --runs references/runs --samples <folder>` prints the
   numbers and draws the samples again. Its `--runs` folder has one folder for each run, named as in
   `references/runs`.

`references/runs` holds the links of each run, so step 3 works without steps 1 and 2. They were made
with lantice at 448c982 and the commits named in [results](./references/results.md).

## Judge a link

A link is right when the target word means the English word in that sentence, alone or as the word that
carries a phrase: `stood up → levée`, `there are → Hay`. It is wrong when it means another word of the
sentence, or when the word is right but belongs to another place: two `was` in a sentence both linked to
`était`. `references/samples.md` has every judged link with its sentence, marked ✓ or ✗.

## What to know first

- More links in a sentence can move a link to a worse word, because lantice takes the first word of the
  sentence that the list has, and not the best answer.
- A number tells little alone. Check the new and the changed links of a change apart: in the first run,
  new links were mostly right and changed links mostly wrong.
- The small words, pronouns and particles fixes live only in `scripts/measure.ts`. They belong to lantice's
  linking step, which sees the sentence, and not to word-graph.
