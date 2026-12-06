#!/usr/bin/env bash
# Downloads the open data the word database is built from into ./sources (not committed).
# Then run: python3 scripts/build_data.py
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p sources/ejdict sources/tatoeba sources/lists sources/npm
# EJDict-hand: public-domain English→Japanese dictionary (kujirahand/EJDict)
for l in a b c d e f g h i j k l m n o p q r s t u v w x y z; do
  curl -sSf -o "sources/ejdict/$l.txt" "https://raw.githubusercontent.com/kujirahand/EJDict/master/src/$l.txt"
done
# Tatoeba: English–Japanese example sentence pairs (CC BY 2.0 FR)
for f in eng/eng_sentences.tsv.bz2 jpn/jpn_sentences.tsv.bz2 eng/eng-jpn_links.tsv.bz2; do
  curl -sSf -o "sources/tatoeba/$(basename "$f")" "https://downloads.tatoeba.org/exports/per_language/$f"
done
# NGSL and TOEIC Service List (CC BY-SA 4.0) as packaged in antdurrant/word.lists (R data)
for f in list_ngsl list_toeic; do
  curl -sSf -o "sources/lists/$f.rda" "https://raw.githubusercontent.com/antdurrant/word.lists/master/data/$f.rda"
done
# NGSL lemma → word forms (from the `ngsl` PyPI package)
pip download ngsl==1.0 --no-deps -q -d sources/lists && tar xzf sources/lists/ngsl-1.0.tar.gz -C sources/lists
# WordNet 3.1 (definitions) and the CMU Pronouncing Dictionary (IPA)
(cd sources/npm && npm pack -q wordnet-db@3.1.14 cmu-pronouncing-dictionary@3.0.0 >/dev/null && for t in *.tgz; do mkdir -p "${t%.tgz}" && tar xzf "$t" -C "${t%.tgz}"; done)
# Python deps for the build: wordfreq (frequencies) and rdata (reads the .rda word lists)
pip install -q wordfreq rdata
echo "Sources ready in ./sources"
