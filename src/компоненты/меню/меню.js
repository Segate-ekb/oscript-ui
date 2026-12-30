/* Меню с клавиатуры. Открыть, закрыть по Esc и нажатию мимо умеет сам браузер (popover);
 * скрипт добавляет то, чего ждут от role="menu": фокус на первом пункте, стрелки по кругу,
 * Home и End, закрытие после выбора. Без скрипта по пунктам ходят клавишей Tab. */
(function () {
	'use strict';

	function items(menu) {
		return Array.from(menu.querySelectorAll('[role="menuitem"]:not(:disabled, [aria-disabled="true"])'));
	}

	// toggle не всплывает — ловится по пути вниз
	document.addEventListener('toggle', function (event) {
		if (event.newState === 'open' && event.target.matches('.menu__panel')) {
			var first = items(event.target)[0];
			if (first) {
				first.focus();
			}
		}
	}, true);

	document.addEventListener('keydown', function (event) {
		if (event.key === 'ArrowDown' && event.target.matches('.menu > [popovertarget]')) {
			event.preventDefault();
			event.target.parentElement.querySelector('.menu__panel').showPopover();
			return;
		}

		var menu = event.target.closest('.menu__panel');
		if (!menu) {
			return;
		}
		var list = items(menu);
		var index = list.indexOf(event.target);
		var next = {
			ArrowDown: (index + 1) % list.length,
			ArrowUp: (index - 1 + list.length) % list.length,
			Home: 0,
			End: list.length - 1
		}[event.key];
		if (list[next]) {
			event.preventDefault();
			list[next].focus();
		} else if (event.key === 'Tab' && menu.popover) {
			menu.hidePopover(); // фокус вернулся на кнопку, и Tab идёт от неё дальше
		}
	});

	document.addEventListener('click', function (event) {
		var item = event.target.closest('.menu__panel[popover] [role="menuitem"]');
		if (item) {
			item.closest('.menu__panel').hidePopover();
		}
	});
})();
