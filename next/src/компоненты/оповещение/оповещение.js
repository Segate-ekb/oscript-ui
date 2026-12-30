/* Оповещение: крестик убирает сообщение со страницы. */
(function () {
	'use strict';

	document.addEventListener('click', function (event) {
		var close = event.target.closest('[data-alert-close]');
		if (close) {
			close.closest('.alert').remove();
		}
	});
})();
