/* Поле: счётчик знаков (data-field-counter), крестик очистки (data-clear) и глазок
 * пароля (data-reveal). Обе кнопки действуют на ввод, рядом с которым стоят. */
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

	document.addEventListener('click', function (event) {
		var button = event.target.closest('[data-clear], [data-reveal]');
		if (!button) {
			return;
		}
		var input = button.parentElement.querySelector('input, textarea');

		if (button.hasAttribute('data-clear')) {
			input.value = '';
			input.dispatchEvent(new Event('input', { bubbles: true }));
			input.focus();
			return;
		}
		var shown = input.type === 'text';
		input.type = shown ? 'password' : 'text';
		button.setAttribute('aria-pressed', String(!shown));
	});
})();
