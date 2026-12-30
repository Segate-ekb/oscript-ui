/* Подсказка: Esc прячет её, не сдвигая указатель, — вдруг она закрыла нужное. Показ и
 * место — дело листа (подсказка.css). */
(function () {
	'use strict';

	document.addEventListener('keydown', function (event) {
		if (event.key !== 'Escape') {
			return;
		}
		document.querySelectorAll('.tooltip:hover, .tooltip:focus-within').forEach(function (tooltip) {
			tooltip.dataset.dismissed = '';
		});
	});

	// Указатель или фокус пришли заново — подсказка снова работает.
	function restore(event) {
		var tooltip = event.target.closest('.tooltip[data-dismissed]');
		if (tooltip && !tooltip.contains(event.relatedTarget)) {
			delete tooltip.dataset.dismissed;
		}
	}
	document.addEventListener('pointerover', restore);
	document.addEventListener('focusin', restore);
})();
