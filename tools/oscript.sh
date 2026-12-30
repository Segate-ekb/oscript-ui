#!/bin/bash
# OneScript с зависимостями репозитория: bash tools/oscript.sh примеры/01-привет.os
OVM="$HOME/.local/share/ovm/stable"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
MODULES="$HERE/oscript_modules"
[ -d "$MODULES" ] || MODULES="$(cd "$(git -C "$HERE" rev-parse --git-common-dir)/.." && pwd)/oscript_modules"
if [ -x "$OVM/bin/oscript" ]; then
	OSCRIPT_CONFIG="lib.system=$OVM/lib;lib.additional=$MODULES" "$OVM/bin/oscript" "$@"
else
	oscript "$@"
fi
