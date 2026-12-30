/* Снекбар: крестик, очередь и показ без перезагрузки страницы:
 *   document.dispatchEvent(new CustomEvent('kit:snackbar', { detail: { text: 'Скопировано', hold: 5 } }));
 * hold — секунд на экране, по умолчанию 5. Уходит сообщение анимацией листа (снекбар.css).
 * На экране оно одно. Сказанное событием сменяет то, что видно. Напечатанные сервером идут по
 * очереди: сначала те, что уходят сами, за ними — те, что ждут крестика. */
(function () {
	'use strict';

	var seen = new WeakSet(); // напечатанные сообщения, которые уже разобраны
	var line = [];            // ждут очереди
	var shown = null;         // на экране

	function place(bar) {
		var parts = Array.from(bar.childNodes);
		bar.replaceChildren();
		// Под открытым модальным слоем страница недоступна — сообщение встаёт внутрь него.
		(Array.from(document.querySelectorAll('dialog:modal')).pop() || document.body).append(bar);
		shown = bar;
		// Скринридер читает то, что появилось в живой области, а не область с готовым текстом.
		window.requestAnimationFrame(function () { bar.prepend.apply(bar, parts); });
	}

	function next() {
		shown = null;
		if (line.length) {
			place(line.shift());
		}
	}

	function remove(bar) {
		bar.remove();
		if (bar === shown) {
			next();
		}
	}

	function printed() {
		return Array.from(document.querySelectorAll('.snackbar:not(.snackbar--inline)'));
	}

	function collect() {
		var bars = printed();
		var fresh = bars.filter(function (bar) { return !seen.has(bar); });
		if (!fresh.length) {
			if (shown && !shown.isConnected) { // страница сменилась и унесла его с собой
				next();
			}
			return;
		}
		fresh.forEach(function (bar) { seen.add(bar); });
		if (bars.length === 1 && !document.querySelector('dialog:modal')) {
			line = [];
			shown = bars[0];
			return;
		}
		var leaves = function (bar) { return bar.classList.contains('snackbar--leaving'); };
		line = fresh.filter(leaves).concat(fresh.filter(function (bar) { return !leaves(bar); }));
		bars.forEach(function (bar) { bar.remove(); });
		next();
	}

	document.addEventListener('click', function (event) {
		var close = event.target.closest('[data-snackbar-close]');
		if (close) {
			remove(close.closest('.snackbar'));
		}
	});

	document.addEventListener('animationend', function (event) {
		if (event.animationName === 'snackbar-out') {
			remove(event.target);
		}
	});

	// Слой, внутри которого стояло сообщение, закрыли — оно переходит на страницу.
	document.addEventListener('close', function (event) {
		if (shown && event.target.contains(shown)) {
			place(shown);
		}
	}, true);

	document.addEventListener('kit:snackbar', function (event) {
		printed().forEach(function (old) { old.remove(); });

		var bar = document.createElement('div');
		var text = document.createElement('span');
		bar.className = 'snackbar snackbar--leaving';
		bar.setAttribute('role', 'status');
		bar.setAttribute('aria-live', 'polite');
		bar.style.setProperty('--snackbar-hold', (event.detail.hold || 5) + 's');
		text.className = 'snackbar__text';
		text.textContent = event.detail.text;
		bar.append(text);
		seen.add(bar);
		place(bar);
	});

	collect();
	document.addEventListener('kit:update', collect); // на странице появились новые узлы
})();
