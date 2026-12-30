/* Флажок «отмечена часть» (data-indeterminate): это состояние — свойство, атрибута для него
 * в HTML нет. Скрипт меняет атрибут на свойство, чтобы состояние прочёл и скринридер; без
 * скрипта черту рисует лист по атрибуту. */
(function () {
	'use strict';

	document.querySelectorAll('[data-indeterminate]').forEach(function (input) {
		input.indeterminate = true;
		input.removeAttribute('data-indeterminate');
	});

	// Флажок, добавленный на страницу позже: первое нажатие состояние снимает.
	document.addEventListener('change', function (event) {
		event.target.removeAttribute('data-indeterminate');
	});
})();
