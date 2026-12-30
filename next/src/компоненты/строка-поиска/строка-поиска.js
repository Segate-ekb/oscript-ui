/* Строка поиска: клавиша «/» ставит курсор в поле с data-search-hotkey. В русской
 * раскладке на той же клавише точка — узнаём её по месту на клавиатуре. */
(function () {
	'use strict';

	document.addEventListener('keydown', function (event) {
		var slash = event.key === '/' || (event.code === 'Slash' && !event.shiftKey);
		if (!slash || event.ctrlKey || event.metaKey || event.altKey
			|| event.target.closest('input, textarea, select, [contenteditable], dialog')) {
			return;
		}
		var input = document.querySelector('[data-search-hotkey]');
		if (input) {
			event.preventDefault();
			input.focus();
			input.select();
		}
	});
})();
