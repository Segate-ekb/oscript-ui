/* Поле: счётчик знаков под полем с пределом длины (data-field-counter) считает на лету. */
(function () {
	'use strict';

	document.addEventListener('input', function (event) {
		var input = event.target;
		var field = input.closest && input.closest('.field');
		var counter = field && field.querySelector('[data-field-counter]');
		if (counter && input.maxLength > 0) {
			counter.textContent = input.value.length + '/' + input.maxLength;
		}
	});
})();
