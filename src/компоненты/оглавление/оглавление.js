/* Оглавление (data-toc): отмечает ссылку раздела, который сейчас читают, — последнего,
 * чей заголовок уже поднялся в верхнюю треть окна. */
(function () {
	'use strict';

	function target(link) {
		var hash = link.getAttribute('href').split('#')[1];
		try {
			return hash ? document.getElementById(decodeURIComponent(hash)) : null;
		} catch (error) {
			return null; // в якоре одинокий «%»
		}
	}

	var observers = [];

	function watch(toc) {
		var entries = Array.from(toc.querySelectorAll('a[href]'))
			.map(function (link) { return { link: link, heading: target(link) }; })
			.filter(function (entry) { return entry.heading; });
		if (!entries.length) {
			return;
		}

		function mark() {
			var passed = entries.filter(function (entry) {
				return entry.heading.getBoundingClientRect().top <= window.innerHeight / 3;
			});
			var current = passed.length ? passed[passed.length - 1] : null;
			entries.forEach(function (entry) {
				if (entry === current) {
					entry.link.setAttribute('aria-current', 'location');
				} else {
					entry.link.removeAttribute('aria-current');
				}
			});
		}

		// Область наблюдения — всё, что выше границы верхней трети: mark зовётся, когда заголовок
		// пересёк эту границу, даже если страница прыгнула сразу через несколько экранов.
		var observer = new IntersectionObserver(mark, { rootMargin: '1000000px 0px -66.6% 0px' });
		entries.forEach(function (entry) { observer.observe(entry.heading); });
		observers.push(observer);
		mark();
	}

	// Обновились узлы страницы — разделы собираются заново: заголовки могли смениться.
	function enable() {
		observers.splice(0).forEach(function (observer) { observer.disconnect(); });
		document.querySelectorAll('[data-toc]').forEach(watch);
	}

	enable();
	document.addEventListener('kit:update', enable);
})();
