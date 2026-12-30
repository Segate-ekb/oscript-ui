/* Блок кода и копируемое значение: кнопка «Копировать» (data-code-copy) кладёт их текст
   в буфер обмена. */
(function () {
	'use strict';

	// На странице без https буфера обмена у скрипта нет — копируем выделением, как руками.
	function copyBySelection(code) {
		var selection = window.getSelection();
		selection.selectAllChildren(code);
		var done = document.execCommand('copy');
		selection.removeAllRanges();
		return done ? Promise.resolve() : Promise.reject();
	}

	function showCopied(button) {
		var label = button.getAttribute('aria-label');
		if (button.hasAttribute('data-copied')) {
			return;
		}
		button.setAttribute('data-copied', '');
		button.setAttribute('aria-label', button.getAttribute('data-code-copied'));
		window.setTimeout(function () {
			button.removeAttribute('data-copied');
			button.setAttribute('aria-label', label);
		}, 2000);
	}

	document.addEventListener('click', function (event) {
		var button = event.target.closest('[data-code-copy]');
		if (!button) {
			return;
		}
		var code = button.closest('.code-block, .copyable').querySelector('code');
		var copied = navigator.clipboard
			? navigator.clipboard.writeText(code.textContent)
			: copyBySelection(code);
		copied.then(function () { showCopied(button); }, function () {});
	});
})();
