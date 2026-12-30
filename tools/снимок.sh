#!/bin/bash
# Снимок страницы безголовым Chrome — посмотреть компонент глазами:
#   bash tools/снимок.sh выгрузка/сайт/компоненты/кнопка.html /tmp/кнопка.png [ширина=1280] [высота=900]
# Браузер берётся из переменной CHROME либо из кэша Playwright.
CH="${CHROME:-$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell 2>/dev/null | tail -1)}"
[ -x "$CH" ] || { echo "нет браузера: задайте CHROME=/путь/к/chrome"; exit 1; }
SRC="$1"
case "$SRC" in http*|file*) ;; /*) SRC="file://$SRC" ;; *) SRC="file://$PWD/$SRC" ;; esac
"$CH" --headless --disable-gpu --hide-scrollbars --screenshot="$2" \
	--window-size="${3:-1280},${4:-900}" --virtual-time-budget=2000 "$SRC" >/dev/null 2>&1
ls -la "$2" | awk '{print $5, $9}'
