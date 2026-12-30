/* Снекбар: крестик и показ без перезагрузки страницы:
 *   document.dispatchEvent(new CustomEvent('kit:snackbar', { detail: { text: 'Скопировано', hold: 5 } }));
 * hold — секунд на экране, по умолчанию 5. Сообщение одно: новое сменяет прежнее.
 * Уходит оно анимацией листа (снекбар.css). */
(function () {
	'use strict';

	document.addEventListener('click', function (event) {
		var close = event.target.closest('[data-snackbar-close]');
		if (close) {
			close.closest('.snackbar').remove();
		}
	});

	document.addEventListener('kit:snackbar', function (event) {
		document.querySelectorAll('.snackbar:not(.snackbar--inline)').forEach(function (old) { old.remove(); });

		var bar = document.createElement('div');
		bar.className = 'snackbar snackbar--leaving';
		bar.setAttribute('role', 'status');
		bar.setAttribute('aria-live', 'polite');
		bar.style.setProperty('--snackbar-hold', (event.detail.hold || 5) + 's');
		// Под открытым модальным слоем страница недоступна — сообщение встаёт внутрь него.
		(Array.from(document.querySelectorAll('dialog:modal')).pop() || document.body).append(bar);

		// Скринридер читает то, что появилось в живой области, а не область с готовым текстом.
		window.requestAnimationFrame(function () {
			var text = document.createElement('span');
			text.className = 'snackbar__text';
			text.textContent = event.detail.text;
			bar.append(text);
		});
	});
})();
