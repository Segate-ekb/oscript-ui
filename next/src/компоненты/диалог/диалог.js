/* Диалог и листы (dialog[data-modal]). Открывает, закрывает и держит фокус сам браузер;
 * скрипт нужен двум вещам:
 *   — слой, напечатанный открытым, становится модальным: фокус внутри, страница под ним замерла;
 *   — подстраховка там, где нет command/commandfor или closedby. */
(function () {
	'use strict';

	document.querySelectorAll('dialog[data-modal][open]').forEach(function (dialog) {
		dialog.removeAttribute('open');
		dialog.showModal();
	});

	if (!('command' in HTMLButtonElement.prototype)) {
		document.addEventListener('click', function (event) {
			var button = event.target.closest('button[commandfor]');
			var dialog = button && document.getElementById(button.getAttribute('commandfor'));
			var command = button && button.getAttribute('command');
			if (!(dialog instanceof HTMLDialogElement)) {
				return;
			}
			if (command === 'show-modal' && !dialog.open) {
				dialog.showModal();
			} else if (command === 'close') {
				dialog.close();
			}
		});
	}

	if (!('closedBy' in HTMLDialogElement.prototype)) {
		// Нажатие мимо: началось и кончилось на затемнении — цель сам dialog, а точка вне его рамки.
		var pressed = null;
		var outside = function (event) {
			var dialog = event.target;
			if (!(dialog instanceof HTMLDialogElement) || dialog.getAttribute('closedby') !== 'any') {
				return null;
			}
			var box = dialog.getBoundingClientRect();
			var inside = event.clientX >= box.left && event.clientX <= box.right
				&& event.clientY >= box.top && event.clientY <= box.bottom;
			return inside ? null : dialog;
		};
		document.addEventListener('pointerdown', function (event) { pressed = outside(event); });
		document.addEventListener('click', function (event) {
			if (pressed && pressed === outside(event)) {
				pressed.close();
			}
		});
		// Esc: событие cancel не всплывает — ловится по пути вниз.
		document.addEventListener('cancel', function (event) {
			if (event.target instanceof HTMLDialogElement && event.target.getAttribute('closedby') === 'none') {
				event.preventDefault();
			}
		}, true);
	}
})();
