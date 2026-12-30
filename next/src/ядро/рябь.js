/* Рябь Material: круг от точки нажатия на элементе с атрибутом data-ripple.
 * Только улучшение: без скрипта нажатие показывает слой состояния (основа.css). */
(function () {
	'use strict';

	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
		return;
	}

	document.addEventListener('pointerdown', function (event) {
		var host = event.target.closest('[data-ripple]');
		if (!host || host.disabled || host.getAttribute('aria-disabled') === 'true') {
			return;
		}

		var box = host.getBoundingClientRect();
		var x = event.clientX - box.left;
		var y = event.clientY - box.top;
		var radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));

		var wave = document.createElement('span');
		wave.className = 'ripple';
		wave.style.left = (x - radius) + 'px';
		wave.style.top = (y - radius) + 'px';
		wave.style.width = wave.style.height = (radius * 2) + 'px';
		host.appendChild(wave);

		var fade = function () {
			window.removeEventListener('pointerup', fade);
			window.removeEventListener('pointercancel', fade);
			wave.classList.add('ripple--out');
			window.setTimeout(function () { wave.remove(); }, 400);
		};
		window.addEventListener('pointerup', fade);
		window.addEventListener('pointercancel', fade);
	});
})();
