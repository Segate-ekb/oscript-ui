/* Карусель: кнопки «назад» и «вперёд» листают ряд на экран и прячутся, когда листать некуда. */
(function () {
	'use strict';

	function refresh(track) {
		var rest = track.scrollWidth - track.clientWidth - track.scrollLeft;
		var box = track.parentElement;
		box.querySelector('[data-carousel-prev]').hidden = track.scrollLeft < 2;
		box.querySelector('[data-carousel-next]').hidden = rest < 2;
	}

	function refreshAll() {
		document.querySelectorAll('[data-carousel]').forEach(refresh);
	}

	document.addEventListener('click', function (event) {
		var button = event.target.closest('[data-carousel-prev], [data-carousel-next]');
		if (!button) {
			return;
		}
		var track = button.parentElement.querySelector('[data-carousel]');
		var step = track.clientWidth * (button.hasAttribute('data-carousel-prev') ? -0.8 : 0.8);
		track.scrollBy({ left: step, behavior: 'smooth' });
	});

	// scroll не всплывает, поэтому слушаем на погружении; наведение оживляет карусель,
	// которую добавили на страницу позже
	document.addEventListener('scroll', function (event) {
		if (event.target.matches && event.target.matches('[data-carousel]')) {
			refresh(event.target);
		}
	}, true);
	document.addEventListener('pointerover', function (event) {
		var box = event.target.closest('.carousel');
		if (box) {
			refresh(box.querySelector('[data-carousel]'));
		}
	});
	window.addEventListener('resize', refreshAll);
	refreshAll();
})();
