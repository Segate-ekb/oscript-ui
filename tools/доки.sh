#!/bin/bash
# Документация кита: каталог docs/, движок oscript-docs. И сайт, и образцы на нём рисует эта
# рабочая копия кита, а не выпущенный пакет.
#   bash tools/доки.sh dev [--port 4000]      пишу и смотрю: страница собирается на каждый запрос
#   bash tools/доки.sh build                  собрать сайт в выгрузка/сайт
#   bash tools/доки.sh check                  проверить ссылки и образцы
#   bash tools/доки.sh preview [--port 4000]  посмотреть собранный сайт
# Движок — команда oscript-docs, иначе его репозиторий: из переменной OSCRIPT_DOCS или соседний
# ../oscript-docs.
cd "$(dirname "$0")/.." || exit 1
SITE=выгрузка/сайт
COMMAND="$1"
shift
case "$COMMAND" in
	dev) set -- dev docs "$@" ;;
	build) set -- build docs --out "$SITE" "$@"; rm -rf "$SITE" ;;
	check) set -- check docs "$@" ;;
	preview) set -- preview "$SITE" "$@" ;;
	*) sed -n '2,9s/^# \{0,1\}//p' tools/доки.sh; exit 1 ;;
esac

# Каталог библиотек, в котором oscript-ui — это рабочая копия: он побеждает установленный пакет.
LIBS="$PWD/выгрузка/библиотеки"
mkdir -p "$LIBS/oscript-ui"
ln -sfn "$PWD/src" "$LIBS/oscript-ui/src"
ln -sfn "$PWD/lib.config" "$LIBS/oscript-ui/lib.config"

if command -v oscript-docs >/dev/null; then
	OSCRIPT_CONFIG="lib.additional=\"$LIBS\"" exec oscript-docs "$@"
fi

DOCS="$(cd "${OSCRIPT_DOCS:-../oscript-docs}" 2>/dev/null && pwd)"
if [ ! -f "$DOCS/src/cmd/main.os" ]; then
	echo "Нет движка документации oscript-docs. Поставьте его: opm install oscript-docs"
	echo "или укажите каталог его репозитория: OSCRIPT_DOCS=/путь/к/oscript-docs bash tools/доки.sh $COMMAND"
	exit 1
fi
OSCRIPT="$HOME/.local/share/ovm/current/bin/oscript"
[ -x "$OSCRIPT" ] || OSCRIPT=oscript
OSCRIPT_CONFIG="lib.additional=\"$LIBS;$DOCS/oscript_modules\"" exec "$OSCRIPT" "$DOCS/src/cmd/main.os" "$@"
