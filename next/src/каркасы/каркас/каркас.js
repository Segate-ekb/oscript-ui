/* Каркас: выехавший ящик закрывается, когда он своё сделал — перешли к якорю этой же
 * страницы либо окно стало широким и ящик встал на своё место слева. Открывает и закрывает
 * его браузер (popovertarget), это работает и без скрипта. */
(function () {
	'use strict';

	function close(drawer) {
		if (drawer && drawer.matches(':popover-open')) {
			drawer.hidePopover();
		}
	}

	document.addEventListener('click', function (event) {
		var link = event.target.closest('.scaffold__drawer a[href]');
		if (link) {
			close(link.closest('.scaffold__drawer'));
		}
	});

	window.matchMedia('(min-width: 1200px)').addEventListener('change', function () {
		document.querySelectorAll('.scaffold__drawer').forEach(close);
	});
})();
