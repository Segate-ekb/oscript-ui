/* Флажок «отмечена часть» (data-indeterminate): это состояние — свойство, атрибута для него
 * в HTML нет. Скрипт меняет атрибут на свойство, чтобы состояние прочёл и скринридер; без
 * скрипта черту рисует лист по атрибуту. */
(function () {
	'use strict';

	function enable() {
		document.querySelectorAll('[data-indeterminate]').forEach(function (input) {
			input.indeterminate = true;
			input.removeAttribute('data-indeterminate');
		});
	}

	enable();
	document.addEventListener('kit:update', enable); // на странице появились новые узлы

	// Флажок добавили, а kit:update не послали: первое нажатие состояние снимает.
	document.addEventListener('change', function (event) {
		event.target.removeAttribute('data-indeterminate');
	});
})();
