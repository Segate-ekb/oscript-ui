/* Значение снятой отметки (data-choice-off): скрытое поле рядом с флажком или тумблером уходит всегда.
 * У отмеченной скрипт убирает его из отправки — сервер получает одно значение, какое бы из
 * одноимённых он ни брал. Без скрипта уходят оба, верное — первым. */
(function () {
	'use strict';

	// Событие приходит и от обычной отправки, и от отправки без перезагрузки: обе собирают FormData.
	document.addEventListener('formdata', function (event) {
		var data = event.formData;
		Array.from(event.target.elements).forEach(function (off) {
			if (!off.hasAttribute('data-choice-off') || off.matches(':disabled')) {
				return;
			}
			var input = off.parentNode.querySelector('.choice__input');
			if (!input.checked && !input.disabled) {
				return;
			}
			var values = data.getAll(off.name);
			values.splice(values.lastIndexOf(off.value), 1);
			data.delete(off.name);
			values.forEach(function (value) { data.append(off.name, value); });
		});
	});
})();
