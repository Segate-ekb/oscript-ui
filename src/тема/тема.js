/* Переключение светлой и тёмной схемы: элемент с атрибутом data-theme-toggle.
 * Значение атрибута — light, dark или auto; пустое значение меняет схему на обратную.
 * Выбор хранится в localStorage («kit-theme»); при загрузке его ставит на <html>
 * строчный скрипт в голове страницы, до первой отрисовки.
 * Состояние кнопки — в aria-pressed: у пустого значения «включена тёмная», у названного —
 * «выбрано это». О смене схемы сообщает событие kit:theme.
 * Открытые рядом окна и рамки того же сайта встают в выбранную схему сами — кроме страниц,
 * где её закрепила тема: у них на <html> стоит data-theme-fixed. */
(function () {
	'use strict';

	var root = document.documentElement;
	var system = window.matchMedia('(prefers-color-scheme: dark)');
	var KEY = 'kit-theme';

	function current() {
		return root.dataset.theme || (system.matches ? 'dark' : 'light');
	}

	function sync() {
		document.querySelectorAll('[data-theme-toggle]').forEach(function (toggle) {
			var value = toggle.dataset.themeToggle;
			var pressed = value ? value === (root.dataset.theme || 'auto') : current() === 'dark';
			toggle.setAttribute('aria-pressed', String(pressed));
		});
	}

	function announce() {
		sync();
		document.dispatchEvent(new CustomEvent('kit:theme', { detail: { theme: current() } }));
	}

	function show(theme) {
		if (theme === 'auto') {
			delete root.dataset.theme;
		} else {
			root.dataset.theme = theme;
		}
		announce();
	}

	function choose(theme) {
		try {
			if (theme === 'auto') {
				window.localStorage.removeItem(KEY);
			} else {
				window.localStorage.setItem(KEY, theme);
			}
		} catch (error) { /* хранилище закрыто — схема живёт до перезагрузки */ }
		show(theme);
	}

	document.addEventListener('click', function (event) {
		var toggle = event.target.closest('[data-theme-toggle]');
		if (!toggle) {
			return;
		}
		choose(toggle.dataset.themeToggle || (current() === 'dark' ? 'light' : 'dark'));
	});

	// система сменила схему, а человек свою не выбирал
	system.addEventListener('change', function () {
		if (!root.dataset.theme) {
			announce();
		}
	});

	// выбор сменили в соседнем окне; key пуст, когда хранилище очистили целиком
	window.addEventListener('storage', function (event) {
		if ((event.key === KEY || event.key === null) && !root.hasAttribute('data-theme-fixed')) {
			show(window.localStorage.getItem(KEY) || 'auto');
		}
	});

	sync();
})();
