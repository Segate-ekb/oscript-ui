#!/bin/bash
# Собирает все примеры: bash собрать.sh  →  выгрузка/*.html (открываются с диска).
cd "$(dirname "$0")" || exit 1
for f in [0-9]*.os; do
	bash ../tools/oscript.sh "$f" && echo "✓ $f" || echo "✗ $f"
done
