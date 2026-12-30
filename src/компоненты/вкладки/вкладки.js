/* Вкладки с панелями: роли tablist, tab и tabpanel для скринридера. Переключают вкладки
 * радиокнопки и лист — это работает и без скрипта; стрелки тоже их собственные. */
(function () {
	'use strict';

	var count = 0;

	function sync(tabs) {
		tabs.querySelectorAll(':scope > .tabs__row > .tabs__tab > .tabs__radio').forEach(function (radio) {
			radio.setAttribute('aria-selected', String(radio.checked));
		});
	}

	function upgrade(tabs) {
		var panels = tabs.querySelectorAll(':scope > .tabs__panel');
		var row = tabs.querySelector(':scope > .tabs__row');
		row.setAttribute('role', 'tablist');
		row.querySelectorAll('.tabs__radio').forEach(function (radio, index) {
			var id = radio.name + '-' + (index + 1) + '-' + (count += 1);
			radio.id = id;
			radio.setAttribute('role', 'tab');
			radio.setAttribute('aria-controls', id + '-panel');
			panels[index].id = id + '-panel';
			panels[index].setAttribute('role', 'tabpanel');
			panels[index].setAttribute('aria-labelledby', id);
		});
		sync(tabs);
	}

	document.querySelectorAll('[data-tabs]').forEach(upgrade);

	document.addEventListener('change', function (event) {
		if (!event.target.matches('.tabs__radio')) {
			return;
		}
		var tabs = event.target.closest('[data-tabs]');
		if (!event.target.hasAttribute('role')) {
			upgrade(tabs); // вкладки появились на странице позже
		}
		sync(tabs);
		event.target.parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	});
})();
