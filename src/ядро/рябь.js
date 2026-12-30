/* Рябь Material: круг от точки нажатия на элементе с атрибутом data-ripple. Круг лежит
 * в своей обрезке по форме элемента (ripple-box): сам элемент может ничего не обрезать —
 * например, чтобы цель нажатия была больше того, что видно.
 * Только улучшение: без скрипта нажатие показывает слой состояния (основа.css).
 * Где рябь не нужна, круга нет вовсе: токен --kit-ripple: none — у всего сайта или у блока. */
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
		// карточка-ссылка: нажимается её заголовок, растянутый на всю карточку, а не кнопки рядом
		var area = host.querySelector('[data-ripple-area]');
		if (area && !area.contains(event.target)) {
			return;
		}
		if (window.getComputedStyle(host).getPropertyValue('--kit-ripple').trim() === 'none') {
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

		var clip = document.createElement('span');
		clip.className = 'ripple-box';
		clip.appendChild(wave);
		host.appendChild(clip);

		var fade = function () {
			window.removeEventListener('pointerup', fade);
			window.removeEventListener('pointercancel', fade);
			wave.classList.add('ripple--out');
			window.setTimeout(function () { clip.remove(); }, 400);
		};
		window.addEventListener('pointerup', fade);
		window.addEventListener('pointercancel', fade);
	});
})();
