#!/usr/bin/env bash
# 単語に分けて、出てくる回数の多いものから 3 つ並べる
set -euo pipefail

words=$(tr -cs 'A-Za-z' '\n' < "$1" | tr '[:upper:]' '[:lower:]' | grep -v '^$')

echo "よく出る単語:"
sort <<< "$words" | uniq -c | sort -k1,1nr -k2 | head -3
echo "words: $(wc -l <<< "$words")"
