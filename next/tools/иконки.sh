#!/bin/bash
# Скачивает значки Material Symbols (Outlined, вес 400, 24 px) по списку tools/иконки.txt
# в src/иконки/svg. Уже скачанные пропускает. Лицензия значков — Apache-2.0.
#   bash tools/иконки.sh
cd "$(dirname "$0")/.." || exit 1
BASE=https://raw.githubusercontent.com/google/material-design-icons/master/symbols/web
OUT=src/иконки/svg
fetch() { # имя-файла адрес
	[ -s "$OUT/$1.svg" ] && return 0
	curl -fsS -m 30 --retry 3 -o "$OUT/$1.svg" "$2" || { echo "нет значка: $1"; rm -f "$OUT/$1.svg"; }
}
grep -v '^#' tools/иконки.txt | while read -r name fill; do
	[ -z "$name" ] && continue
	fetch "$name" "$BASE/$name/materialsymbolsoutlined/${name}_24px.svg"
	[ "$fill" = "*" ] && fetch "$name-fill" "$BASE/$name/materialsymbolsoutlined/${name}_fill1_24px.svg"
done
ls "$OUT" | wc -l
