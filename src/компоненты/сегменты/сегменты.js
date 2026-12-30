/* Наборы полей у сегментов (data-segment-set). Какой набор виден, решает лист; скрипт
 * отключает поля скрытых: браузер их не проверяет и с формой не отправляет.
 * Форму с наборами сервер печатает с novalidate (data-segment-form) — без скрипта обязательное
 * поле скрытого набора не пустило бы её молча. Скрипт проверку возвращает. */
(function () {
	'use strict';

	function sync(group) {
		var row = group.querySelector('.segments__row');
		Array.from(group.children).forEach(function (set) {
			var place = set.getAttribute('data-segment-set');
			if (place) {
				set.disabled = !row.children[place - 1].querySelector('input').checked;
			}
		});
	}

	function syncAll() {
		document.querySelectorAll('.segments--compound').forEach(sync);
		document.querySelectorAll('[data-segment-form]').forEach(function (form) {
			form.noValidate = false;
			form.removeAttribute('data-segment-form');
		});
	}

	syncAll();
	window.addEventListener('pageshow', syncAll);        // «назад»: браузер вернул прежний выбор
	document.addEventListener('kit:update', syncAll);    // на странице появились новые узлы
	document.addEventListener('reset', function () { window.setTimeout(syncAll); });
	document.addEventListener('change', function (event) {
		var row = event.target.closest('.segments__row');
		if (row) {
			sync(row.parentElement);
		}
	});
})();
