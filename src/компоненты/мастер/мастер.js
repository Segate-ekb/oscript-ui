/* Мастер (data-wizard): на экране один шаг, «Дальше» проверяет его поля родной проверкой
 * браузера. Включённый мастер отмечен data-wizard-live. Разметку, которая появилась на странице
 * позже, скрипт включает по событию kit:update на document; включённые остаются на своём шаге.
 * Форму вернули с ошибкой (detail.refused — эта форма) — открывается шаг, где она. */
(function () {
	'use strict';

	var current = new WeakMap(); // мастер → номер открытого шага, с нуля
	var owners = new WeakMap(); // пара кнопок → её мастер: кнопки могут стоять вне мастера

	function stepsOf(wizard) {
		return Array.from(wizard.querySelectorAll(':scope > [data-wizard-step]'));
	}

	// Пара кнопок мастера ищется от ближнего к дальнему: id мастера неповторим лишь в пределах
	// одной печати, а в окне может стоять разметка другой.
	function navOf(wizard) {
		var selector = '[data-wizard-nav="' + CSS.escape(wizard.getAttribute('data-wizard')) + '"]';
		var places = [wizard, wizard.closest('form'), wizard.closest('dialog'), document];
		return places.reduce(function (found, place) {
			return found || (place && place.querySelector(selector));
		}, null);
	}

	function isFree(wizard) {
		return wizard.hasAttribute('data-wizard-free');
	}

	// Кнопки отправки ждут последнего шага — все кнопки этой формы, где бы они ни стояли. Не ждут
	// кнопка внутри шага и кнопка с formnovalidate: она отправляет незаконченное.
	function holdSubmit(wizard, hold) {
		var form = wizard.closest('form');
		Array.from(form ? form.elements : []).forEach(function (button) {
			if (button.type !== 'submit' || button.formNoValidate || button.closest('[data-wizard-step]')) {
				return;
			}
			if (hold && !button.hidden) {
				button.hidden = true;
				button.setAttribute('data-wizard-held', '');
			} else if (!hold && button.hasAttribute('data-wizard-held')) {
				button.hidden = false;
				button.removeAttribute('data-wizard-held');
			}
		});
	}

	function show(wizard, index, moveFocus) {
		var steps = stepsOf(wizard);
		var free = isFree(wizard);
		var last = steps.length - 1;
		var nav = navOf(wizard);
		var bar = wizard.querySelector(':scope > [data-wizard-bar]');
		current.set(wizard, index);

		steps.forEach(function (step, number) { step.hidden = number !== index; });
		bar.querySelectorAll('[data-wizard-go]').forEach(function (button, number) {
			var item = button.parentElement;
			item.classList.toggle('steps__step--done', !free && number < index);
			if (number === index) {
				item.setAttribute('aria-current', 'step');
			} else {
				item.removeAttribute('aria-current');
			}
		});
		if (nav) {
			owners.set(nav, wizard);
			nav.hidden = false;
			nav.querySelector('[data-wizard-back]').hidden = index === 0;
			nav.querySelector('[data-wizard-next]').hidden = index === last;
		}
		if (!free) {
			holdSubmit(wizard, index !== last);
		}

		if (moveFocus) {
			var title = steps[index].querySelector('legend');
			title.tabIndex = -1;
			title.focus({ preventScroll: true });
			bar.scrollIntoView({ block: 'nearest' });
		}
	}

	// Первое негодное поле шага. Форма с novalidate проверку браузера выключила — и здесь тоже.
	function wrongField(wizard, step) {
		var form = wizard.closest('form');
		return form && form.noValidate ? undefined
			: Array.from(step.querySelectorAll('input, select, textarea')).find(function (input) {
				return input.willValidate && !input.validity.valid;
			});
	}

	// Вперёд мастер идёт через каждый шаг: с первого на третий — только если годен и второй.
	function go(wizard, target) {
		var steps = stepsOf(wizard);
		var from = current.get(wizard);
		if (target === from || !steps[target]) {
			return;
		}
		for (var index = from; !isFree(wizard) && index < target; index++) {
			var wrong = wrongField(wizard, steps[index]);
			if (wrong) {
				if (index !== from) {
					show(wizard, index, true);
				}
				wrong.reportValidity();
				return;
			}
		}
		show(wizard, target, true);
	}

	function start(wizard) {
		var steps = stepsOf(wizard);
		if (!steps.length) {
			return;
		}
		// Разметку обновили на месте: человек остаётся на своём шаге, если сервер не вернул ошибку.
		var index = Number(wizard.getAttribute('data-wizard-start')) - 1;
		if (current.has(wizard) && !wizard.hasAttribute('data-wizard-error')) {
			index = current.get(wizard);
		}
		index = Math.min(index, steps.length - 1);
		// Окно, напечатанное открытым, уже отдало фокус: полю, которое сейчас спрячется, либо своей
		// прокрутке, которой не станет. Оттуда фокус переходит в открытый шаг.
		var active = document.activeElement;
		var focused = active.closest('[data-wizard-step]');
		var losing = focused ? wizard.contains(focused) && focused !== steps[index]
			: active !== document.body && active.contains(wizard);

		wizard.setAttribute('data-wizard-live', '');
		wizard.querySelector(':scope > [data-wizard-bar]').hidden = false;
		show(wizard, index, losing);
	}

	function enable(refused) {
		document.querySelectorAll('[data-wizard]').forEach(function (wizard) {
			var last = stepsOf(wizard).length - 1;
			if (!current.has(wizard) || last < 0 || (refused && wizard.closest('form') === refused)) {
				start(wizard);
			} else {
				show(wizard, Math.min(current.get(wizard), last), false); // шагов и кнопок могло прибавиться
			}
		});
	}

	document.addEventListener('click', function (event) {
		var button = event.target.closest('[data-wizard-go], [data-wizard-back], [data-wizard-next]');
		if (!button) {
			return;
		}
		var nav = button.closest('[data-wizard-nav]');
		var wizard = nav ? owners.get(nav) : button.closest('[data-wizard]');
		if (!wizard) {
			return;
		}
		if (nav) {
			go(wizard, current.get(wizard) + (button.hasAttribute('data-wizard-next') ? 1 : -1));
		} else {
			go(wizard, Array.from(wizard.querySelectorAll('[data-wizard-go]')).indexOf(button));
		}
	});

	// Enter в поле — «Дальше», а не отправка формы с середины.
	document.addEventListener('keydown', function (event) {
		var input = event.target;
		if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented
			|| !(input instanceof HTMLInputElement) || /^(button|submit|reset|image|file|color)$/.test(input.type)) {
			return;
		}
		var step = input.closest('[data-wizard-step]');
		var wizard = step && step.parentElement;
		if (!wizard || !current.has(wizard) || isFree(wizard)
			|| current.get(wizard) === stepsOf(wizard).length - 1) {
			return;
		}
		event.preventDefault();
		go(wizard, current.get(wizard) + 1);
	});

	// Форму отправляют, а негодное поле на спрятанном шаге: открыть его шаг, иначе браузеру негде
	// показать сообщение и отправка молча не состоится. Событий столько, сколько негодных полей;
	// нужно первое.
	var opened = false;
	document.addEventListener('invalid', function (event) {
		var input = event.target;
		var step = input.closest('[data-wizard-step]');
		if (opened || !step || !step.hidden || !current.has(step.parentElement)) {
			return;
		}
		opened = true;
		show(step.parentElement, stepsOf(step.parentElement).indexOf(step), false);
		setTimeout(function () {
			opened = false;
			if (document.activeElement !== input) {
				input.reportValidity();
			}
		});
	}, true);

	// Сброшенную форму заполняют сначала.
	document.addEventListener('reset', function (event) {
		event.target.querySelectorAll('[data-wizard-live]').forEach(function (wizard) {
			show(wizard, 0, false);
		});
	});

	document.addEventListener('kit:update', function (event) { enable(event.detail && event.detail.refused); });
	enable(null);
})();
