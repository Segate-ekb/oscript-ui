/* Площадка выбора файла (data-file-drop): принимает перетащенное в любом своём месте
 * и подсвечивается, пока файл несут над ней. Выбор одной кнопкой (data-file-name): рядом
 * с кнопкой стоят имена выбранных файлов. */
(function () {
	'use strict';

	function zoneOf(event) {
		var zone = event.target.closest && event.target.closest('[data-file-drop]');
		return zone && !zone.querySelector('input:disabled') ? zone : null;
	}

	document.addEventListener('dragover', function (event) {
		var zone = zoneOf(event);
		if (zone && Array.from(event.dataTransfer.types).includes('Files')) {
			event.preventDefault();
			zone.toggleAttribute('data-dragover', true);
		}
	});

	document.addEventListener('dragleave', function (event) {
		var zone = zoneOf(event);
		if (zone && !zone.contains(event.relatedTarget)) {
			zone.removeAttribute('data-dragover');
		}
	});

	document.addEventListener('drop', function (event) {
		var zone = zoneOf(event);
		if (!zone || !event.dataTransfer.files.length) {
			return;
		}
		event.preventDefault();
		zone.removeAttribute('data-dragover');

		var input = zone.querySelector('input');
		var files = event.dataTransfer.files;
		if (!input.multiple && files.length > 1) {
			var first = new DataTransfer();
			first.items.add(files[0]);
			files = first.files;
		}
		input.files = files;
		input.dispatchEvent(new Event('change', { bubbles: true }));
	});

	function showName(input) {
		var place = input.closest('.file__compact');
		place = place && place.querySelector('[data-file-name]');
		if (place) {
			place.textContent = Array.from(input.files).map(function (file) { return file.name; }).join(', ');
		}
	}

	document.addEventListener('change', function (event) {
		if (event.target.type === 'file') {
			showName(event.target);
		}
	});

	/* Значения сбрасываются после события, а не до него. */
	document.addEventListener('reset', function (event) {
		setTimeout(function () {
			event.target.querySelectorAll('input[type="file"]').forEach(showName);
		});
	});
})();
