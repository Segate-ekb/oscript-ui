/* Отказ проверки под полем вместо пузыря браузера: у полей формы с data-field-errors и у поля,
 * которое несёт этот признак само. Проверяет по-прежнему браузер: негодную форму он не
 * отправляет, а скрипт переносит его отказ на место пояснения и ставит фокус в первое негодное
 * поле. Свои слова вместо слов браузера поле приносит в data-field-error-<ограничение>, а слова
 * приложения, общие для всех полей, — в таких же атрибутах шаблон знака ошибки: первый на странице.
 *
 * data-field-check="адрес" — значение судит ещё и сервер, пока его набирают: GET
 * адрес?имя=значение, ответ 409 — отказ, его текст — в теле; 2xx — годится. Всё прочее и сбой
 * сети молчат: последнее слово за сервером при отправке. */
(function () {
	'use strict';

	// Урезанная статика читает строки скрипта: по селектору с классом она решила бы, что скрипт нужен
	// каждому сайту, где есть поле, а по имени блока — что нужны флажок и выбор файла. Поэтому блоки
	// названы в выражении, а части поля ищутся по имени класса без точки.
	var CONTROL = /(field|file|checkbox)__input$/;
	var REASONS = [
		['customError', 'server'], ['badInput', 'type'], ['valueMissing', 'required'],
		['typeMismatch', 'type'], ['patternMismatch', 'pattern'], ['tooShort', 'minlength'],
		['tooLong', 'maxlength'], ['rangeUnderflow', 'min'], ['rangeOverflow', 'max'],
		['stepMismatch', 'step']
	];
	var CHECK_DELAY = 500; // мс тишины до вопроса серверу
	var checks = new WeakMap(); // ввод → { timer, abort, pending, value, refusal }
	var errors = 0; // сколько отказов показано: из этого числа их id
	var first = null; // первое негодное поле этой отправки

	function isOwn(input) {
		return CONTROL.test(input.className) && !input.hasAttribute('data-field-draft')
			&& (input.closest('[data-field-errors]') || (input.form && input.form.hasAttribute('data-field-errors')));
	}

	function blockOf(input) {
		return CONTROL.exec(input.className)[1];
	}

	function hostOf(input) {
		return input.closest('.' + blockOf(input));
	}

	function partOf(node, name) {
		return node.getElementsByClassName(name)[0];
	}

	function hasError(input) {
		return hostOf(input).classList.contains(blockOf(input) + '--error');
	}

	// С чем работает человек: у поля-списка настоящий ввод спрятан за строкой набора.
	function faceOf(input) {
		return (input.hidden && input.parentElement.querySelector('[data-field-draft]')) || input;
	}

	function reasonOf(input) {
		var found = REASONS.find(function (pair) { return input.validity[pair[0]]; });
		return found ? found[1] : '';
	}

	// Слово приложения из настроек; «%1» в нём — предел, который стоит на самом поле. Пустой список
	// просят выбрать, а не заполнить, о негодном значении говорят по типу поля: эти слова — по типу.
	function commonWord(input, reason) {
		var picked = /^(select|checkbox|file)/.exec(input.type);
		var kind = picked ? picked[0] : reason === 'type' && input.type;
		var text = [kind, reason].reduce(function (found, one) {
			var name = 'data-field-error-' + one;
			var words = !found && one && document.querySelector('template[data-field-error-icon][' + name + ']');
			return words ? words.getAttribute(name) : found;
		}, '');
		return text.replace('%1', function () {
			var limit = input.getAttribute(reason) || '';
			return input.type === 'date' && limit
				? new Date(limit + 'T00:00').toLocaleDateString(document.documentElement.lang || undefined) : limit;
		});
	}

	// Отказ слышен там же, где виден: id — его строка, пусто — отказа нет. У поля-списка об этом
	// знают оба ввода: строка набора берёт связи у настоящего. Пояснение не стирается, а прячется:
	// ссылка на него остаётся, и скринридер прочтёт оба текста.
	function describe(input, id) {
		new Set([input, faceOf(input)]).forEach(function (one) {
			var ids = (one.getAttribute('aria-describedby') || '').split(' ').filter(function (other) {
				return other && other !== id && document.getElementById(other);
			});
			if (id) {
				ids.unshift(id);
				one.setAttribute('aria-invalid', 'true');
			} else {
				one.removeAttribute('aria-invalid');
			}
			if (ids.length) {
				one.setAttribute('aria-describedby', ids.join(' '));
			} else {
				one.removeAttribute('aria-describedby');
			}
		});
	}

	// Знак ошибки в конце поля — тот же, что печатает сервер; место занято — не нужен.
	function signOf(input) {
		var selector = 'template[data-field-error-icon]';
		var template = hostOf(input).querySelector(selector) || (input.form && input.form.querySelector(selector));
		return blockOf(input) === 'field' && template ? template.content.firstElementChild : null;
	}

	function addSign(input) {
		var box = input.parentElement;
		var sign = signOf(input);
		if (sign && !partOf(box, 'field__icon--trailing') && !partOf(box, 'field__button')) {
			var place = input;
			while (place.nextElementSibling && /field__(label|affix)/.test(place.nextElementSibling.className)) {
				place = place.nextElementSibling;
			}
			place.after(sign.cloneNode(true));
		}
	}

	function removeSign(input) {
		var sign = signOf(input);
		var icon = sign && partOf(input.parentElement, 'field__icon--trailing');
		if (icon && icon.isEqualNode(sign)) {
			icon.remove();
		}
	}

	function isCheckbox(input) {
		return /checkbox/.test(input.className);
	}

	// У флажка пояснение лежит прямо в нём, у остальных — в строке под полем.
	function noteClass(input) {
		return isCheckbox(input) ? input.classList[0].replace('input', 'note') : 'field__note';
	}

	// Пояснение либо отказ, который напечатал сервер.
	function noteOf(input) {
		return Array.from(hostOf(input).getElementsByClassName(noteClass(input))).find(function (note) {
			return !note.hasAttribute('data-field-error');
		});
	}

	function placeError(input, error) {
		var host = hostOf(input);
		error.className = noteClass(input);
		if (isCheckbox(input)) {
			host.append(error);
			return;
		}
		var notes = partOf(host, 'field__notes');
		if (!notes) {
			notes = document.createElement('div');
			notes.className = 'field__notes';
			host.append(notes);
		}
		notes.prepend(error);
	}

	function showError(input) {
		var host = hostOf(input);
		var reason = reasonOf(input);
		var text = input.getAttribute('data-field-error-' + reason) || commonWord(input, reason) || input.validationMessage;
		var error = host.querySelector('[data-field-error]');

		if (!error) {
			if (hasError(input)) {
				clearError(input); // отказ, напечатанный сервером, — про прежнее значение
			}
			error = document.createElement('span');
			error.setAttribute('data-field-error', reason);
			error.id = 'field-error-' + (++errors);
			if (reason === 'server') {
				error.setAttribute('role', 'alert'); // человек ещё набирает: фокус текста не прочтёт
			}
			error.textContent = text;
			placeError(input, error);
			var note = noteOf(input);
			if (note) {
				note.hidden = true;
			}
			addSign(input);
			host.classList.add(blockOf(input) + '--error');
			describe(input, error.id);
		}
		error.setAttribute('data-field-error', reason);
		if (error.textContent !== text) {
			error.textContent = text;
		}
	}

	function clearError(input) {
		var host = hostOf(input);
		var error = host.querySelector('[data-field-error]');
		var note = noteOf(input);
		var notes = partOf(host, 'field__notes');

		if (error) {
			error.remove();
			if (note) {
				note.hidden = false;
			}
		} else if (note) {
			note.remove(); // на месте пояснения стоял отказ сервера
		}
		if (notes && !notes.children.length) {
			notes.remove();
		}
		removeSign(input);
		host.classList.remove(blockOf(input) + '--error');
		describe(input, '');
	}

	document.addEventListener('invalid', function (event) {
		var input = event.target;
		if (!first) {
			first = input;
			// событий столько, сколько негодных полей; к этому времени мастер откроет и нужный шаг
			setTimeout(function () {
				if (isOwn(first)) {
					faceOf(first).focus();
				}
				first = null;
			});
		}
		if (isOwn(input)) {
			event.preventDefault();
			showError(input);
		}
	}, true);

	// Отказ стоит, пока не исправлено то, о чём он говорит. О другом нарушении скажет отправка:
	// обязательное поле начали заполнять — рано сообщать, что адрес неполный.
	document.addEventListener('input', function (event) {
		var input = event.target;
		if (!isOwn(input)) {
			return;
		}
		if (input.hasAttribute('data-field-check')) {
			check(input, CHECK_DELAY);
		}
		if (hasError(input)) {
			var error = hostOf(input).querySelector('[data-field-error]');
			if (error && error.getAttribute('data-field-error') === reasonOf(input)) {
				showError(input);
			} else {
				clearError(input);
			}
		}
	});

	document.addEventListener('change', function (event) {
		if (event.target.hasAttribute('data-field-check') && isOwn(event.target)) {
			check(event.target, 0);
		}
	});

	// Ответ про это значение уже есть — второй раз не спрашивают; негодное для браузера и
	// пустое — тоже. Отказ сервера держит форму родной проверкой, как и все остальные.
	function check(input, delay) {
		var state = checks.get(input) || {};
		var value = input.value;
		checks.set(input, state);
		clearTimeout(state.timer);
		state.typed = value;
		refuse(input, state.value === value ? state.refusal : '');
		if (!value || state.value === value || state.pending === value) {
			return;
		}
		state.timer = setTimeout(function () {
			if (input.value !== value || !input.validity.valid) {
				return;
			}
			if (state.abort) {
				state.abort.abort();
			}
			state.abort = new AbortController();
			state.pending = value;
			askServer(input, value, state.abort.signal).then(function (refusal) {
				if (input.value === value && checks.get(input) === state) {
					state.value = value;
					state.refusal = refusal;
					refuse(input, refusal);
				}
			}).catch(function () { /* сеть, чужой ответ или уже набрано другое */ }).then(function () {
				if (state.pending === value) {
					state.pending = null;
				}
			});
		}, delay);
	}

	function refuse(input, refusal) {
		input.setCustomValidity(refusal);
		if (refusal) {
			showError(input);
		}
	}

	// Текст отказа сервера; пустая строка — значение годится.
	function askServer(input, value, signal) {
		var url = new URL(input.getAttribute('data-field-check'), document.baseURI);
		url.searchParams.set(input.name, value);
		return fetch(url, { signal: signal, headers: { Accept: 'text/plain, text/html' } }).then(function (response) {
			if (response.ok) {
				return '';
			}
			if (response.status !== 409) {
				throw new Error(response.status);
			}
			return response.text().then(function (text) {
				if (/html/i.test(response.headers.get('Content-Type'))) {
					text = new DOMParser().parseFromString(text, 'text/html').body.textContent;
				}
				return text.replace(/\s+/g, ' ').trim() || response.statusText || '409';
			});
		});
	}

	// Прежний ответ сервера больше ничего не держит: форму сбросили либо значение сменил сервер.
	function forget(input) {
		if (input.hasAttribute('data-field-check')) {
			clearTimeout((checks.get(input) || {}).timer);
			checks.delete(input);
			input.setCustomValidity('');
		}
	}

	document.addEventListener('reset', function (event) {
		Array.from(event.target.elements).filter(isOwn).forEach(function (input) {
			forget(input);
			if (hostOf(input).querySelector('[data-field-error]')) {
				clearError(input);
			}
		});
	});

	// Форма ушла — отказ браузера своё сказал: в ответе будет отказ сервера либо ничего.
	document.addEventListener('submit', function (event) {
		Array.from(event.target.elements).filter(isOwn).forEach(function (input) {
			if (hostOf(input).querySelector('[data-field-error]')) {
				clearError(input);
			}
		});
	});

	// Страницу обновили на месте. Вопрос серверу и отказ живут, пока в поле то значение, о котором
	// они: сервер мог поставить другое, а мог напечатать прежний отказ там, где его уже исправляют.
	function revise(input, refused) {
		var error = hostOf(input).querySelector('[data-field-error]');
		var state = checks.get(input);
		if (state && state.typed !== input.value) {
			forget(input);
		} else if (state && !state.refusal) {
			state.value = null; // было свободно — а теперь, может быть, уже нет
		}
		if (error && error.getAttribute('data-field-error') === reasonOf(input)) {
			describe(input, error.id);
		} else if (error || (hasError(input) && !refused && isChanged(input))) {
			clearError(input);
		}
	}

	// Значение не то, что напечатал сервер. У выбора и файла напечатанного значения нет.
	function isChanged(input) {
		return isCheckbox(input) ? input.checked !== input.defaultChecked
			: 'defaultValue' in input && !input.files && input.value !== input.defaultValue;
	}

	document.addEventListener('kit:update', function (event) {
		var refused = event.detail && event.detail.refused;
		document.querySelectorAll('input, select, textarea').forEach(function (input) {
			if (isOwn(input)) {
				revise(input, refused && input.form === refused);
			}
		});
	});
})();
