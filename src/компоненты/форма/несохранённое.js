/* Несохранённые изменения формы (data-unsaved): пока в ней есть значение не то, что напечатал сервер,
 * на форме стоит класс form--dirty, и лист показывает слово в ряду кнопок. Вернули значения назад —
 * изменений нет. Отказ сервера ничего не сохранил: форма, вернувшаяся с ошибкой, — тоже несохранённая. */
(function () {
	'use strict';

	var refused = new WeakSet(); // формы, которые сервер вернул с отказом

	function isChanged(control) {
		if (!control.name || /^(hidden|submit|button|image|reset|fieldset|output)$/.test(control.type)) {
			return false;
		}
		if (/^(radio|checkbox)$/.test(control.type)) {
			return control.checked !== control.defaultChecked;
		}
		if (control.type === 'file') {
			return control.files.length > 0;
		}
		if (control.options) {
			var options = Array.from(control.options);
			var marked = options.filter(function (option) { return option.defaultSelected; });
			if (!control.multiple) { // без отметки браузер выбирает первый доступный, из нескольких — последний
				marked = marked.length ? marked.slice(-1) : options.filter(function (option) { return !option.disabled; }).slice(0, 1);
			}
			return options.some(function (option) { return option.selected !== marked.includes(option); });
		}
		return control.value !== control.defaultValue;
	}

	function mark(form) {
		form.classList.toggle('form--dirty', refused.has(form) || Array.from(form.elements).some(isChanged));
	}

	function markAll() {
		document.querySelectorAll('form[data-unsaved]').forEach(mark);
	}

	['input', 'change', 'reset'].forEach(function (name) {
		document.addEventListener(name, function (event) {
			var form = event.target.form || event.target;
			if (form.nodeName === 'FORM' && form.hasAttribute('data-unsaved')) {
				if (name === 'reset') {
					refused.delete(form);
				}
				window.setTimeout(function () { mark(form); }); // сброс меняет значения после события
			}
		});
	});

	// Страницу обновили на месте: сохранённое напечатано как есть, отказ — вместе с набранным.
	document.addEventListener('kit:update', function (event) {
		var form = event.detail && event.detail.refused;
		refused = new WeakSet(form ? [form] : []);
		markAll();
	});
	window.addEventListener('pageshow', markAll); // «назад»: браузер вернул набранное

	document.querySelectorAll('form[data-unsaved]').forEach(function (form) {
		if (form.querySelector('[aria-invalid="true"]')) {
			refused.add(form);
		}
	});
	markAll();
})();
