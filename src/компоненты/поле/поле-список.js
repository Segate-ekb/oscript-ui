/* Поле-список (data-field-list): значения через запятую показываются плашками. Ввод, который
 * напечатал сервер, остаётся в форме со своим именем и всей строкой, только прячется; набирает
 * человек в строке рядом (data-field-draft), и каждая правка сразу попадает в него. Плашку скрипт
 * берёт из шаблона поля (data-field-chip). Поле, которое появилось на странице позже, включается
 * по событию kit:update на document; включённое не трогается. */
(function () {
	'use strict';

	function draftOf(input) {
		return input.parentElement.querySelector('[data-field-draft]');
	}

	function chipsOf(input) {
		return input.parentElement.querySelector('[data-field-chips]');
	}

	// Пустые значения и повторы отбрасываются.
	function split(text) {
		return text.split(',').map(function (part) { return part.trim(); }).filter(function (part, index, all) {
			return part && all.indexOf(part) === index;
		});
	}

	function chipValues(input) {
		return Array.from(chipsOf(input).children, function (chip) { return chip.firstElementChild.textContent; });
	}

	// Всё значение поля — вместе с тем, что набрано, но плашкой ещё не стало.
	function valueOf(input) {
		return split(chipValues(input).concat(draftOf(input).value).join(',')).join(', ');
	}

	function addChips(input, values) {
		var template = input.parentElement.querySelector('template[data-field-chip]').content.firstElementChild;
		var present = chipValues(input);
		values.forEach(function (value) {
			if (present.includes(value)) {
				return;
			}
			var chip = template.cloneNode(true);
			var button = chip.lastElementChild;
			chip.firstElementChild.textContent = value;
			button.setAttribute('aria-label', button.getAttribute('aria-label') + ': ' + value);
			chipsOf(input).append(chip);
		});
	}

	// То, что говорит о плашках: их перечень для скринридера и пример, который нужен лишь пустому полю.
	function sync(input) {
		var values = chipValues(input).join(', ');
		var status = input.parentElement.querySelector('[data-field-status]');
		if (status.textContent !== values) {
			status.textContent = values;
		}
		draftOf(input).placeholder = values ? ' ' : input.placeholder;
	}

	function write(input) {
		sync(input);
		var value = valueOf(input);
		if (input.value !== value) {
			input.value = value;
			input.dispatchEvent(new Event('input', { bubbles: true }));
		}
	}

	// Плашки меняются целым значением, поэтому это уже и change.
	function changed(input) {
		write(input);
		input.dispatchEvent(new Event('change', { bubbles: true }));
	}

	function commit(input) {
		addChips(input, split(draftOf(input).value));
		draftOf(input).value = '';
		changed(input);
	}

	function draw(input) {
		chipsOf(input).textContent = '';
		draftOf(input).value = '';
		addChips(input, split(input.value));
		sync(input);
	}

	// Строка набора говорит за спрятанный ввод: его подпись, пояснение, ошибка — у неё. Сервер мог
	// напечатать их заново, и номера в id сдвинулись, — поэтому связи ставятся при каждом включении.
	function tie(input) {
		var draft = draftOf(input);
		var status = input.parentElement.querySelector('[data-field-status]');
		var label = input.labels[0]; // подпись, уже отданная строке набора, здесь не видна
		status.id = input.id + '-status';
		draft.id = input.id + '-draft';
		if (label) {
			label.htmlFor = draft.id;
		}
		draft.setAttribute('aria-describedby',
			[status.id, input.getAttribute('aria-describedby')].filter(Boolean).join(' '));
		['aria-invalid', 'list', 'inputmode', 'autocapitalize'].forEach(function (attribute) {
			if (input.hasAttribute(attribute)) {
				draft.setAttribute(attribute, input.getAttribute(attribute));
			} else {
				draft.removeAttribute(attribute);
			}
		});
		if (input.required) {
			draft.setAttribute('aria-required', 'true');
		} else {
			draft.removeAttribute('aria-required');
		}
	}

	function build(input) {
		var area = document.createElement('span');
		var list = document.createElement('span');
		var draft = document.createElement('input');
		var status = document.createElement('span');
		var label = input.labels[0];
		var name = label ? label.textContent : input.getAttribute('aria-label');
		var focused = document.activeElement === input; // окно, напечатанное открытым, уже отдало ему фокус

		list.className = 'field__chip-list';
		list.setAttribute('role', 'list');
		list.setAttribute('data-field-chips', '');
		status.className = 'visually-hidden';
		status.setAttribute('role', 'status');
		status.setAttribute('data-field-status', '');

		draft.className = 'field__input';
		draft.autocomplete = 'off';
		draft.setAttribute('data-field-draft', '');
		if (name) {
			list.setAttribute('aria-label', name);
			if (!label) {
				draft.setAttribute('aria-label', name);
			}
		}

		area.className = 'field__chips';
		area.append(list, draft, status);
		input.before(area);
		input.hidden = true;
		tie(input);
		if (focused) {
			draft.focus();
		}
	}

	// Поле закрыли для правки: снова обычная строка.
	function dismantle(input) {
		var label = draftOf(input).labels[0];
		if (label) {
			label.htmlFor = input.id;
		}
		draftOf(input).parentElement.remove();
		input.hidden = false;
	}

	function enable() {
		document.querySelectorAll('[data-field-list]').forEach(function (input) {
			var draft = draftOf(input);
			if (input.disabled || input.readOnly) {
				if (draft) {
					dismantle(input);
				}
				return; // строки хватает: менять в ней нечего
			}
			if (draft && input.hidden) {
				tie(input);
				// включено; строку могли заменить на месте — тогда плашки рисуются заново
				if (valueOf(input) !== split(input.value).join(', ')) {
					draw(input);
				}
				return;
			}
			if (draft) {
				draft.parentElement.remove();
			}
			build(input);
			draw(input);
		});
	}

	// Ввод, чья это строка набора.
	function ownerOf(node) {
		return node.hasAttribute && node.hasAttribute('data-field-draft')
			? node.parentElement.parentElement.querySelector('[data-field-list]') : null;
	}

	// На погружении: Enter с набранным добавляет значение раньше, чем его увидят отправка формы
	// и мастер. Пустая строка Enter не держит — он работает как в любом поле.
	document.addEventListener('keydown', function (event) {
		var input = ownerOf(event.target);
		if (!input || event.isComposing) {
			return;
		}
		if (event.key === 'Enter' && event.target.value.trim()) {
			event.preventDefault();
			commit(input);
		} else if (event.key === 'Backspace' && !event.target.value && !event.repeat && chipsOf(input).lastElementChild) {
			chipsOf(input).lastElementChild.remove();
			changed(input);
		}
	}, true);

	// Запятая кончает значение; из вставленного «а, б, в» хвост остаётся в строке.
	document.addEventListener('input', function (event) {
		var input = ownerOf(event.target);
		var draft = event.target;
		if (!input) {
			return;
		}
		var cut = event.isComposing ? -1 : draft.value.lastIndexOf(',');
		if (cut >= 0) {
			addChips(input, split(draft.value.slice(0, cut)));
			draft.value = draft.value.slice(cut + 1).trimStart();
		}
		write(input);
	});

	// Ушли из строки — набранное становится плашкой. Кроме ухода в кнопку отправки: новая плашка
	// сдвинула бы её из-под указателя, а значение в форме и так полное.
	document.addEventListener('focusout', function (event) {
		var input = ownerOf(event.target);
		var next = event.relatedTarget;
		if (input && event.target.value.trim() && !(next && next.type === 'submit')) {
			commit(input);
		}
	});

	document.addEventListener('click', function (event) {
		var button = event.target.closest('[data-field-chip-remove]');
		if (button) {
			var input = button.closest('.field__chips').parentElement.querySelector('[data-field-list]');
			button.parentElement.remove();
			changed(input);
			draftOf(input).focus();
			return;
		}
		// щелчок мимо плашек — в строку набора, как в любом поле
		var area = event.target.closest('.field__chips');
		if (area) {
			area.querySelector('[data-field-draft]').focus();
		}
	});

	document.addEventListener('reset', function (event) {
		setTimeout(function () {
			Array.from(event.target.elements).forEach(function (input) {
				if (input.hasAttribute('data-field-list') && input.hidden) {
					draw(input);
				}
			});
		});
	});

	document.addEventListener('kit:update', enable);
	window.addEventListener('pageshow', enable); // «назад»: браузер вернул набранное
	enable();
})();
