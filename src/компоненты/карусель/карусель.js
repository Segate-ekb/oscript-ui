/* Карусель: кнопки «назад» и «вперёд» листают ряд на экран либо на одну ячейку
 * (data-carousel="one"). Кнопки поверх ленты прячутся, когда листать некуда; вынесенные из
 * карусели (aria-controls — id ленты) остаются на месте и становятся недоступными. */
(function () {
	'use strict';

	var BUTTONS = '[data-carousel-prev], [data-carousel-next]';

	function trackOf(button) {
		var id = button.getAttribute('aria-controls');
		return id ? document.getElementById(id) : button.parentElement.querySelector('[data-carousel]');
	}

	function refresh(track) {
		var left = track.scrollLeft < 2;
		var right = track.scrollWidth - track.clientWidth - track.scrollLeft < 2;
		track.parentElement.querySelectorAll(':scope > .carousel__button').forEach(function (button) {
			button.hidden = button.hasAttribute('data-carousel-prev') ? left : right;
		});
		if (track.id) {
			document.querySelectorAll('[aria-controls="' + CSS.escape(track.id) + '"]').forEach(function (button) {
				if (button.matches(BUTTONS)) {
					button.disabled = button.hasAttribute('data-carousel-prev') ? left : right;
				}
			});
		}
	}

	function refreshAll() {
		document.querySelectorAll('[data-carousel]').forEach(refresh);
	}

	// Куда листать: на экран — на 80 % ширины; по одной — к началу соседней ячейки, даже если
	// ленту остановили посреди ячейки или она упёрлась в конец.
	function shift(track, forward) {
		if (track.getAttribute('data-carousel') !== 'one' || !track.firstElementChild) {
			return track.clientWidth * (forward ? 0.8 : -0.8);
		}
		var step = track.firstElementChild.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0);
		var place = track.scrollLeft / step;
		var next = forward ? Math.floor(place + 0.1) + 1 : Math.ceil(place - 0.1) - 1;
		return next * step - track.scrollLeft;
	}

	document.addEventListener('click', function (event) {
		var button = event.target.closest(BUTTONS);
		var track = button && trackOf(button);
		if (track) {
			track.scrollBy({ left: shift(track, button.hasAttribute('data-carousel-next')), behavior: 'smooth' });
		}
	});

	// scroll не всплывает, поэтому слушаем на погружении; наведение оживляет карусель, которую
	// добавили на страницу, а kit:update не послали
	['scroll', 'scrollend'].forEach(function (name) {
		document.addEventListener(name, function (event) {
			if (event.target.matches && event.target.matches('[data-carousel]')) {
				refresh(event.target);
			}
		}, true);
	});
	document.addEventListener('pointerover', function (event) {
		var box = event.target.closest('.carousel');
		if (box) {
			refresh(box.querySelector('[data-carousel]'));
		}
	});
	window.addEventListener('resize', refreshAll);
	document.addEventListener('kit:update', refreshAll); // на странице появились новые узлы
	refreshAll();
})();
