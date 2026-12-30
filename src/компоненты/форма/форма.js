/* Сохранение сразу (data-autosubmit): отметку переключили, вариант или файл выбрали — форма ушла,
 * как от кнопки. Без скрипта её отправляют кнопкой. */
(function () {
	'use strict';

	document.addEventListener('change', function (event) {
		var control = event.target;
		if (!control.matches('[data-autosubmit]') || !control.form || (control.type === 'file' && !control.files.length)) {
			return;
		}
		control.form.requestSubmit();
	});
})();
