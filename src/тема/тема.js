/* Переключение светлой и тёмной схемы: элемент с атрибутом data-theme-toggle.
 * Значение атрибута — light, dark или auto; пустое значение меняет схему на обратную.
 * Выбор хранится в localStorage («kit-theme»); при загрузке его ставит на <html>
 * строчный скрипт в голове страницы, до первой отрисовки.
 * Состояние кнопки — в aria-pressed: у пустого значения «включена тёмная», у названного —
 * «выбрано это». О смене схемы сообщает событие kit:theme.
 * Открытые рядом окна и рамки того же сайта встают в выбранную схему сами — кроме страниц,
 * где её назвали тема или приложение: у них на <html> стоит data-theme-fixed.
 * Форма с атрибутом data-theme-form — переключатель, выбор которого хранит приложение: страница
 * перекрашивается сразу, набранное в полях остаётся, а форма уходит на сервер в фоне. */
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

	// Отправки идут по очереди: последней до сервера дойдёт последняя. Не дошла — следующая
	// страница придёт в прежней схеме, и это лучше перезагрузки посреди работы.
	var sending = Promise.resolve();

	document.addEventListener('submit', function (event) {
		var form = event.target;
		var button = event.submitter;
		if (event.defaultPrevented || !button || !form.hasAttribute('data-theme-form')) {
			return;
		}
		event.preventDefault();
		var body = new URLSearchParams(new FormData(form, button));
		sending = sending.then(function () {
			return fetch(form.action, { method: 'POST', body: body, redirect: 'manual', keepalive: true });
		}).catch(function () { /* см. выше */ });

		var focused = document.activeElement === button;
		show(button.value);
		if (focused) { // нажатая кнопка спряталась, на её месте — парная
			(button.nextElementSibling || button.previousElementSibling).focus();
		}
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

	document.addEventListener('kit:update', sync); // на странице появились новые узлы
	sync();
})();
