#!/bin/bash
# Прогон тестов кита: bash tools/тесты.sh [опции oneunit, например -s Ядро --mode flat]
# На машине разработчика берёт OneScript и oneunit из ovm (stable), а зависимости —
# из oscript_modules репозитория; там, где ovm нет (CI), зовёт oneunit как есть.
cd "$(dirname "$0")/.." || exit 1
OVM="$HOME/.local/share/ovm/stable"
if [ -d "$OVM/lib/oneunit" ]; then
	MODULES="$(cd .. && pwd)/oscript_modules"
	# В рабочем дереве git (worktree) каталога зависимостей нет — берём из основного.
	[ -d "$MODULES" ] || MODULES="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)/oscript_modules"
	OSCRIPT_CONFIG="lib.system=$OVM/lib;lib.additional=$MODULES" \
		"$OVM/bin/oscript" "$OVM/lib/oneunit/src/cli/main.os" execute -r "$@"
else
	oneunit execute -r "$@"
fi
