#!/usr/bin/env bash
# 引用し忘れを 1 つ入れてある。bash は名前を "my" と "notes.txt" に分けてしまう
# エディタの波線は ShellCheck の警告。"$name" と引用すると消える
set -eu

name="my notes.txt"
echo "買うもの: 牛乳" > "$name"
cp $name backup.txt
cat backup.txt
