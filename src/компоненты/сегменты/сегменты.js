/* Наборы полей у сегментов (data-segment-set). Какой набор виден, решает лист; скрипт
 * отключает поля скрытых: браузер их не проверяет и с формой не отправляет.
 * Форму с наборами сервер печатает с novalidate (data-segment-form) — без скрипта обязательное
 * поле скрытого набора не пустило бы её молча. Скрипт проверку возвращает.
 * У группы с data-segment-blank поля скрытых наборов уходят пустыми: отключённых в отправке нет,
 * их имена скрипт дописывает сам. */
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

	document.addEventListener('formdata', function (event) {
		Array.from(event.target.elements).forEach(function (control) {
			var set = control.closest('[data-segment-blank] > [data-segment-set]');
			var field = control.name && !control.disabled && !/^(checkbox|radio|file|submit|button|image|reset)$/.test(control.type);
			if (set && set.disabled && field && !set.parentNode.closest(':disabled') && !event.formData.has(control.name)) {
				event.formData.append(control.name, '');
			}
		});
	});
})();
