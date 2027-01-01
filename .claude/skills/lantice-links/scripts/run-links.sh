#!/bin/bash
# Runs lantice's word-links against this word-graph checkout as it is, and copies the French and Spanish
# links to <out>. lantice is left as it was.
#
# run-links.sh <lantice> <out> [--analyser]
set -euo pipefail

lantice=$(realpath "$1")
out=$(realpath -m "$2")
flag=${3:-}
word_graph=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)

if [ -n "$(git -C "$lantice" status --porcelain)" ]; then
  echo "lantice has changes. Commit or stash them first, because this script restores its files." >&2
  exit 1
fi

restore() {
  git -C "$lantice" checkout -- scripts
  if [ -L "$lantice/node_modules" ]; then rm "$lantice/node_modules"; fi
}
trap restore EXIT

# word-links needs only citty, consola, es-toolkit and valibot, which word-graph has too.
if [ ! -e "$lantice/node_modules" ]; then ln -s "$word_graph/node_modules" "$lantice/node_modules"; fi
if [ "$flag" = "--analyser" ]; then
  sed -i "s|'--output', output\]|'--output', output, '--analyser']|" "$lantice/scripts/word-links.ts"
fi

(cd "$lantice" && node scripts/word-links.ts --word-graph "$word_graph")
mkdir -p "$out"
cp "$lantice"/scripts/corpus/links/{fr,es}.json "$out/"
