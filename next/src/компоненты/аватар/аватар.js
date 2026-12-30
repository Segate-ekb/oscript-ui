/* Аватар: фотография, которая не загрузилась, убирается — под ней видны инициалы.
 * Без скрипта поверх инициалов остаётся знак битой картинки. */
(function () {
	'use strict';

	function removeBroken(image) {
		if (image.matches && image.matches('.avatar__image') && image.complete && !image.naturalWidth) {
			image.remove();
		}
	}

	// error не всплывает, поэтому слушаем на погружении; то, что сломалось раньше скрипта, ищем сами
	document.addEventListener('error', function (event) { removeBroken(event.target); }, true);
	document.querySelectorAll('.avatar__image').forEach(removeBroken);
})();
