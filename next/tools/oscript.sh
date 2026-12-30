#!/bin/bash
# OneScript с зависимостями репозитория: bash tools/oscript.sh tools/витрина.os кнопка
# Нужен сценариям, которым мало самого кита (движок документации зовёт oscript-md).
OVM="$HOME/.local/share/ovm/stable"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
MODULES="$(cd "$HERE/.." && pwd)/oscript_modules"
[ -d "$MODULES" ] || MODULES="$(cd "$(git -C "$HERE" rev-parse --git-common-dir)/.." && pwd)/oscript_modules"
if [ -x "$OVM/bin/oscript" ]; then
	OSCRIPT_CONFIG="lib.system=$OVM/lib;lib.additional=$MODULES" "$OVM/bin/oscript" "$@"
else
	oscript "$@"
fi
