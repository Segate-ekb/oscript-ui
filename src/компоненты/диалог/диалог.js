/* Диалог и листы (dialog[data-modal]). Открывает, закрывает и держит фокус сам браузер;
 * скрипт нужен трём вещам:
 *   — слой, напечатанный открытым, становится модальным: фокус внутри, страница под ним замерла;
 *     с адресом закрытия (data-close-href) этот адрес после закрытия встаёт в строку браузера —
 *     обновление страницы слой снова не откроет. То же со слоем, который появился на странице
 *     позже: о нём говорит событие kit:update;
 *   — ссылка с data-dialog-open или data-dialog-close открывает и закрывает слой на месте;
 *     без скрипта она ведёт на страницу, где слой уже открыт или его нет;
 *   — подстраховка там, где нет command/commandfor или closedby. */
(function () {
	'use strict';

	function raise() {
		document.querySelectorAll('dialog[data-modal][open]:not(:modal)').forEach(function (dialog) {
			var address = location.href;
			dialog.removeAttribute('open');
			dialog.showModal();
			dialog.addEventListener('close', function () {
				// пока слой был открыт, со страницы могли уйти: её адрес уже не этого слоя
				if (dialog.hasAttribute('data-close-href') && location.href === address) {
					history.replaceState(history.state, '', dialog.getAttribute('data-close-href'));
				}
			}, { once: true });
		});
	}

	raise();
	document.addEventListener('kit:update', raise);

	document.addEventListener('click', function (event) {
		var link = event.target.closest('a[data-dialog-open], a[data-dialog-close]');
		// с клавишей ссылку открывают в новой вкладке — ей и остаётся
		if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			return;
		}
		var opens = link.hasAttribute('data-dialog-open');
		var dialog = document.getElementById(link.getAttribute(opens ? 'data-dialog-open' : 'data-dialog-close'));
		if (!(dialog instanceof HTMLDialogElement) || dialog.open === opens) {
			return; // слоя на странице нет — переход
		}
		event.preventDefault();
		if (opens) {
			dialog.showModal();
		} else {
			dialog.close();
		}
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
