/* Ползунок: закрашенная часть дорожки и число рядом идут за ручкой. */
(function () {
	'use strict';

	function sync(input) {
		var share = (input.value - input.min) / (input.max - input.min);
		input.parentElement.style.setProperty('--_value', share);

		var output = input.closest('.slider').querySelector('.slider__value');
		if (output) {
			output.textContent = input.value;
		}
	}

	function syncAll() {
		document.querySelectorAll('.slider__input').forEach(sync);
	}

	document.addEventListener('input', function (event) {
		if (event.target.matches('.slider__input')) {
			sync(event.target);
		}
	});
	// Сброс формы и возврат «Назад» меняют значение без события input.
	document.addEventListener('reset', function () { window.setTimeout(syncAll); });
	window.addEventListener('pageshow', syncAll);
	document.addEventListener('kit:update', syncAll); // на странице появились новые узлы
})();
