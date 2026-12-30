/* Переключение светлой и тёмной схемы: элемент с атрибутом data-theme-toggle.
 * Значение атрибута — light, dark или auto; пустое значение меняет схему на обратную.
 * Выбор хранится в localStorage («kit-theme»); при загрузке его ставит на <html>
 * строчный скрипт в голове страницы, до первой отрисовки. */
(function () {
	'use strict';

	var root = document.documentElement;
	var KEY = 'kit-theme';

	function current() {
		return root.dataset.theme
			|| (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
	}

	function apply(theme) {
		if (theme === 'auto') {
			delete root.dataset.theme;
		} else {
			root.dataset.theme = theme;
		}
		try {
			if (theme === 'auto') {
				window.localStorage.removeItem(KEY);
			} else {
				window.localStorage.setItem(KEY, theme);
			}
		} catch (error) { /* хранилище закрыто — схема живёт до перезагрузки */ }
		document.dispatchEvent(new CustomEvent('kit:theme', { detail: { theme: current() } }));
	}

	document.addEventListener('click', function (event) {
		var toggle = event.target.closest('[data-theme-toggle]');
		if (!toggle) {
			return;
		}
		apply(toggle.dataset.themeToggle || (current() === 'dark' ? 'light' : 'dark'));
	});
})();
