/* Отправка формы и переход без перезагрузки (data-quiet), окно по адресу (data-dialog-open).
 *
 * Сервер ни о чём не знает и отвечает как обычно: страницей или переадресацией. Скрипт забирает
 * ответ и меняет на экране только то, что сервер напечатал иначе, чем в прошлый раз. Сравниваются
 * два печатных листа — прежний и новый, — а не страница с листом: набранное в полях, раскрытое,
 * отмеченное другими скриптами в сравнение не попадает и потому остаётся.
 *
 * Не вышло — сеть, выгрузка файла, другие лист и скрипты — браузер отправляет и переходит сам.
 * Исполненную отправку скрипт не повторяет. После каждой замены — событие kit:update. */
(function () {
	'use strict';

	var printed = null;            // что напечатал сервер: { html, body } — копии без следов скриптов
	var liveOf = new WeakMap();    // напечатанный узел → узел на экране
	var guests = new WeakMap();    // окно, принесённое по адресу → как его напечатал сервер
	var shown = bare(location.href); // адрес страницы, которая сейчас на экране
	var moved = false;             // менял ли скрипт адрес вкладки
	var self = document.currentScript; // тег этого скрипта

	function bare(url) {
		return new URL(url, location.href).href.split('#')[0];
	}

	function pathOf(url) {
		return new URL(url, location.href).pathname;
	}

	function isBar(node) {
		return node.nodeType === 1 && node.classList.contains('snackbar') && !node.classList.contains('snackbar--inline');
	}

	/* --- два листа: какой узел прежнего стал каким узлом нового --- */

	var ids = { was: '', now: '' }; // адреса страниц, с которых листы: от них считаются адреса форм

	// Номер в конце id даёт печать — «field-3», «menu-2-note»: появилась запись выше, и он сдвинулся.
	// Такой id о сходстве не говорит ничего.
	function ownId(node) {
		return node.id && !/-\d+(-|$)/.test(node.id) ? node.id : '';
	}

	function kindOf(node) {
		return node.nodeType === 1
			? node.nodeName + '.' + (node.getAttribute('class') || '').trim().split(/\s+/)[0] : '#' + node.nodeType;
	}

	// Можно ли одному узлу стать другим. Поле с другим именем и форма с другим адресом — чужие:
	// набранное в них не переезжает. Снекбар всегда новый: то же сообщение — ещё одно событие.
	function fits(a, b) {
		if (kindOf(a) !== kindOf(b) || (a.nodeType === 1 && isBar(b))) {
			return false;
		}
		var same = function (name) { return a.getAttribute(name) === b.getAttribute(name); };
		switch (a.nodeName) {
			case 'INPUT':
				return a.type === b.type && (/^(radio|checkbox)$/.test(a.type)
					? same('value') && loose(a.name) === loose(b.name) : same('name'));
			case 'SELECT':
			case 'TEXTAREA':
				return same('name');
			case 'FORM':
				return new URL(a.getAttribute('action') || '', ids.was).pathname
					=== new URL(b.getAttribute('action') || '', ids.now).pathname;
			case 'IMG': // прежняя картинка на миг осталась бы под новым именем
			case 'IFRAME':
			case 'VIDEO':
			case 'AUDIO':
				return same('src');
		}
		return true;
	}

	function loose(text) {
		return text.replace(/-\d+(?=-|$)/g, '-#');
	}

	// Отпечаток узла со всем содержимым, без номеров печати.
	var prints = new WeakMap();
	function printOf(node) {
		if (!prints.has(node)) {
			var text = node.nodeType === 1 ? node.nodeName : node.nodeValue.trim();
			if (node.nodeType === 1) {
				Array.from(node.attributes).forEach(function (attribute) {
					var exact = /^(href|action|value|src)$/.test(attribute.name);
					text += ' ' + attribute.name + '=' + (exact ? attribute.value : loose(attribute.value));
				});
				node.childNodes.forEach(function (child) { text += '|' + printOf(child); });
			}
			var hash = 7;
			for (var i = 0; i < text.length; i++) {
				hash = (hash * 31 + text.charCodeAt(i)) | 0;
			}
			prints.set(node, hash);
		}
		return prints.get(node);
	}

	// Приметы узла: адреса, имена, подписи и тексты всего, что в нём есть, с весом.
	function marksOf(node, marks) {
		if (node.nodeType === 3 && node.nodeValue.trim()) {
			marks.set(node.nodeValue.trim(), 1);
		} else if (node.nodeType === 1 && node.nodeName !== 'svg') {
			['href', 'action', 'src', 'aria-label', 'title', 'commandfor', 'data-dialog-open'].forEach(function (name) {
				if (node.getAttribute(name)) {
					marks.set(name + '=' + node.getAttribute(name), 2);
				}
			});
			if (ownId(node)) {
				marks.set('#' + node.id, 2);
			}
			if (node.name) {
				marks.set(node.name + '=' + (/^(radio|checkbox|hidden|submit)$/.test(node.type) ? node.value : ''), 2);
			}
			node.childNodes.forEach(function (child) { marksOf(child, marks); });
		}
		return marks;
	}

	// Приметы, которые в списке есть только у одного узла: у строки заказа — ссылка на него,
	// а не статус, одинаковый у десятка.
	function ownMarks(nodes) {
		var owners = new Map();
		var all = nodes.map(function (node) {
			var marks = marksOf(node, new Map());
			marks.forEach(function (weight, mark) { owners.set(mark, owners.has(mark) ? null : node); });
			return marks;
		});
		var totals = new Map();
		all.forEach(function (marks, place) {
			var total = 0;
			marks.forEach(function (weight, mark) { total += owners.get(mark) ? weight : 0; });
			totals.set(nodes[place], { marks: marks, total: total });
		});
		return { owners: owners, totals: totals };
	}

	function isPlain(node) {
		var active = 'a, button, input, select, textarea, details, dialog, form, iframe, video, audio';
		return node.nodeType !== 1 || !(node.matches(active) || node.querySelector(active));
	}

	// Пары «новый узел → прежний» среди детей одного родителя: по своему id, по отпечатку, по
	// приметам и, наконец, по месту. По месту — только то, что не спутать: единственного такого рода,
	// ячейки одной строки таблицы и то, где нет ссылок, кнопок и полей. Запись списка чужой записью
	// не становится: вместе с ней переехали бы отметка, раскрытое меню и фокус.
	function pair(before, after) {
		var pairs = new Map();
		var free = new Set(before);
		var left = function () { return after.filter(function (b) { return !pairs.has(b); }); };
		var take = function (a, b) {
			pairs.set(b, a);
			free.delete(a);
		};
		[ownId, printOf].forEach(function (keyOf) {
			var index = new Map();
			free.forEach(function (a) {
				var key = keyOf(a);
				if (key) {
					index.set(key, (index.get(key) || []).concat(a));
				}
			});
			left().forEach(function (b) {
				var list = index.get(keyOf(b)) || [];
				var place = list.findIndex(function (a) { return fits(a, b); });
				if (place >= 0) {
					take(list.splice(place, 1)[0], b);
				}
			});
		});
		if (!free.size || !left().length) {
			return pairs;
		}

		var old = ownMarks(Array.from(free));
		var fresh = ownMarks(left());
		left().forEach(function (b) {
			var votes = new Map();
			var mine = fresh.totals.get(b);
			mine.marks.forEach(function (weight, mark) {
				var a = fresh.owners.get(mark) && old.owners.get(mark);
				if (a && free.has(a) && fits(a, b)) {
					votes.set(a, (votes.get(a) || 0) + weight);
				}
			});
			var best = Array.from(votes).sort(function (x, y) { return y[1] - x[1]; })[0];
			if (best && best[1] * 2 > Math.min(mine.total, old.totals.get(best[0]).total)) {
				take(best[0], b);
			}
		});

		var groups = new Map();
		var group = function (node) {
			var kind = kindOf(node);
			if (!groups.has(kind)) {
				groups.set(kind, { a: [], b: [] });
			}
			return groups.get(kind);
		};
		free.forEach(function (a) { group(a).a.push(a); });
		left().forEach(function (b) { group(b).b.push(b); });
		groups.forEach(function (set) {
			var plain = set.a.concat(set.b).every(isPlain);
			var record = set.a[0] && /^(TR|LI|ARTICLE|DETAILS|DIALOG)$/.test(set.a[0].nodeName)
				&& set.a[0].parentNode.nodeName !== 'THEAD';
			var single = set.a.length === 1 && set.b.length === 1 && !record;
			var cells = set.a.length === set.b.length && /^T[DH]$/.test(set.a[0].nodeName);
			set.b.forEach(function (b, place) {
				if ((plain || single || cells) && set.a[place] && fits(set.a[place], b)) {
					take(set.a[place], b);
				}
			});
		});
		return pairs;
	}

	/* --- замена: отличия нового листа от прежнего — на экран --- */

	var turn = null; // идущая замена: { fresh, forced, news, later, said }

	function link(from, live) {
		liveOf.set(from, live);
		from.childNodes.forEach(function (child, place) {
			if (live.childNodes[place]) {
				link(child, live.childNodes[place]);
			}
		});
	}

	function graft(node) {
		var live = document.importNode(node, true);
		link(node, live);
		return live;
	}

	function drop(live) {
		if (!live || !live.isConnected) {
			return;
		}
		if (isBar(live) && !turn.news && live.classList.contains('snackbar--leaving')) {
			return; // досмотрят и уйдёт само
		}
		if (live.nodeType === 1) {
			[live].concat(Array.from(live.getElementsByTagName('dialog'))).forEach(function (dialog) {
				if (dialog.nodeName === 'DIALOG' && dialog.open) {
					dialog.close(); // фокус вернётся туда, откуда окно открыли
				}
			});
		}
		live.remove();
	}

	// Ошибку у поля человек мог уже снять правкой, а сервер напечатал её снова — точно такой же:
	// в листах отличия нет, на экране есть.
	function isErased(name, to, live) {
		return name === 'class' ? /--error( |$)/.test(to)
			: /^aria-(invalid|describedby)$/.test(name) && live.getAttribute(name) !== to;
	}

	function setAttributes(a, b, live) {
		var names = new Set(a.getAttributeNames().concat(b.getAttributeNames()));
		names.forEach(function (name) {
			var from = a.getAttribute(name);
			var to = b.getAttribute(name);
			if ((from === to && !isErased(name, to, live)) || (name === 'open' && live.nodeName === 'DIALOG')) {
				return; // открытые окна — в settleDialogs
			}
			if (name === 'class') { // классы, которые поставил скрипт, остаются
				(from || '').split(/\s+/).filter(Boolean).forEach(function (one) { live.classList.remove(one); });
				(to || '').split(/\s+/).filter(Boolean).forEach(function (one) { live.classList.add(one); });
			} else if (to === null) {
				live.removeAttribute(name);
			} else {
				live.setAttribute(name, to);
			}
			if (name === 'open') {
				turn.said.add(live);
			} else if (name === 'data-indeterminate') {
				live.indeterminate = to !== null;
			}
		});
		if (turn.fresh && live.nodeName === 'DETAILS') {
			live.open = b.hasAttribute('open');
			turn.said.add(live);
		}
	}

	// Значение элемента формы строкой: напечатанное сервером и то, что в нём сейчас.
	function valueOf(control, live) {
		if (/^(radio|checkbox)$/.test(control.type)) {
			return String(live ? control.checked : control.hasAttribute('checked'));
		}
		if (control.nodeName === 'SELECT') {
			var options = Array.from(control.options);
			var picked = options.filter(function (option) { return live ? option.selected : option.hasAttribute('selected'); });
			if (!picked.length && !control.multiple) {
				picked = options.filter(function (option) { return !option.disabled; }).slice(0, 1);
			}
			return JSON.stringify(picked.slice(control.multiple ? 0 : -1).map(function (option) { return option.value; }));
		}
		return live ? control.value : control.defaultValue;
	}

	function setValue(live, value) {
		if (/^(radio|checkbox)$/.test(live.type)) {
			live.checked = value === 'true';
		} else if (live.nodeName === 'SELECT') {
			var picked = JSON.parse(value);
			Array.from(live.options).forEach(function (option) { option.selected = picked.includes(option.value); });
		} else {
			live.value = value;
		}
	}

	// Человек значение не трогал — встаёт новое с сервера; трогал — остаётся его. Ставится оно
	// последним: до того номера в именах радиокнопок сдвигаются, и браузер снимает отметки сам.
	function keepValue(a, b, live) {
		var now = valueOf(live, true);
		var wanted = now === valueOf(a) || turn.forced(live) ? valueOf(b) : now;
		turn.later.push(function () {
			if (valueOf(live, true) !== wanted) {
				setValue(live, wanted);
			}
		});
	}

	function renew(a, b, live) {
		liveOf.set(b, live);
		if (live.nodeType !== 1) {
			if (a.nodeValue !== b.nodeValue) {
				live.nodeValue = b.nodeValue;
			}
			return;
		}
		if (/^(INPUT|SELECT|TEXTAREA)$/.test(live.nodeName) && live.type !== 'file') {
			keepValue(a, b, live);
		}
		setAttributes(a, b, live);
		renewChildren(a, b, live);
	}

	function renewChildren(a, b, live) {
		var before = Array.from(a.childNodes);
		var after = Array.from(b.childNodes);
		var isText = function (node) { return node.nodeType === 3; };
		if (before.every(isText) && after.every(isText)) {
			var changed = a.textContent !== b.textContent;
			if (changed) {
				live.textContent = b.textContent;
			}
			if (after.length) {
				liveOf.set(after[0], changed ? live.firstChild : liveOf.get(before[0]));
			}
			return;
		}

		var pairs = pair(before, after);
		var kept = new Set(pairs.values());
		before.forEach(function (node) {
			if (!kept.has(node)) {
				drop(liveOf.get(node));
			}
		});

		// Узлы, которые добавил скрипт, стоят где стояли. Свои идут по порядку: cursor — первый
		// ещё не разобранный; узел сразу за ним остаётся на месте, а cursor дождётся своей очереди.
		var own = new Set();
		kept.forEach(function (node) { own.add(liveOf.get(node)); });
		var next = function (node) {
			while (node && !own.has(node)) {
				node = node.nextSibling;
			}
			return node;
		};
		var cursor = next(live.firstChild);
		after.forEach(function (node) {
			var old = pairs.get(node);
			var place = old && liveOf.get(old);
			if (!place || !place.isConnected) { // новый либо убранный со страницы: сервер печатает его снова
				live.insertBefore(graft(node), cursor);
				return;
			}
			if (place.parentNode === live) {
				if (place === cursor || (cursor && place === next(cursor.nextSibling))) {
					cursor = next(place.nextSibling);
				} else if (live.moveBefore) {
					live.moveBefore(place, cursor);
				} else {
					live.insertBefore(place, cursor);
				}
			}
			renew(old, node, place);
		});
	}

	// Замена целиком: лист a сменился листом b на узле live.
	function update(a, b, live, options) {
		turn = Object.assign({ later: [], said: new Set() }, options);
		turn.news = Array.from(b.getElementsByClassName('snackbar')).some(isBar);
		var active = document.activeElement;
		var range = null;
		try {
			range = [active.selectionStart, active.selectionEnd, active.selectionDirection];
		} catch (error) { /* у этого элемента выделения нет */ }
		var home = [];
		for (var node = active; node; node = node.parentElement) {
			home.push(node);
		}
		var opened = Array.from(document.getElementsByTagName('details')).filter(function (details) { return details.open; });

		renew(a, b, live);

		turn.later.forEach(function (settle) { settle(); });
		opened.forEach(function (details) { // общее имя аккордеона сдвинулось — браузер закрыл лишние
			if (details.isConnected && !details.open && !turn.said.has(details)) {
				details.open = true;
			}
		});
		if (options.after) {
			options.after();
		}
		if (!active.isConnected) { // узел сменился целиком: фокус — на его единственного двойника рядом
			var near = home.find(function (one) { return one.isConnected; });
			var twins = Array.from(near ? near.getElementsByTagName(active.nodeName) : []).filter(function (one) {
				return kindOf(one) === kindOf(active);
			});
			active = twins.length === 1 && near !== document.body && !turn.fresh ? twins[0] : null;
		}
		if (active && active !== document.body) {
			if (document.activeElement !== active) {
				active.focus({ preventScroll: true });
			}
			if (range && range[0] !== null && document.activeElement === active && active.selectionStart !== range[0]) {
				active.setSelectionRange(range[0], range[1], range[2]);
			}
		}
		turn = null;
	}

	/* --- страница --- */

	function snapshot() {
		var html = document.documentElement.cloneNode(false);
		if (!html.hasAttribute('data-theme-fixed')) {
			html.removeAttribute('data-theme'); // схему поставил браузер посетителя, а не сервер
		}
		printed = { html: html, body: document.body.cloneNode(true) };
		link(printed.body, document.body);
	}

	function parse(text) {
		var next = new DOMParser().parseFromString(text, 'text/html');
		// на странице со скриптом содержимое noscript — текст; у разобранной без него — узлы
		next.querySelectorAll('noscript').forEach(function (node) { node.textContent = node.innerHTML; });
		return next;
	}

	function isTokens(node) {
		return node.nodeName === 'STYLE' && node.textContent.indexOf('@layer kit.tokens{') === 0;
	}

	// Листы и скрипты страницы. Тема не в счёт: её переменные меняются на месте.
	function resources(page) {
		return Array.from(page.querySelectorAll('link, script, head style')).map(nameOf).filter(Boolean);
	}

	function nameOf(node) {
		if (node.nodeName === 'LINK') {
			return node.relList.contains('stylesheet') ? node.getAttribute('href') : '';
		}
		return isTokens(node) || /json/.test(node.type) ? '' : node.getAttribute('src') || node.textContent;
	}

	// Страница не этого рода: без скрипта кита либо с листом или скриптом, которого здесь нет, —
	// другая версия, другой раздел сайта.
	function isStrange(next) {
		var here = new Set(resources(document));
		var wanted = resources(next);
		return (self && !wanted.includes(nameOf(self))) || wanted.some(function (one) { return !here.has(one); });
	}

	// Относительные адреса куска, напечатанного для другой страницы, — от той страницы, а не от этой.
	function resolveAddresses(root, url) {
		[root].concat(Array.from(root.getElementsByTagName('*'))).forEach(function (node) {
			['href', 'src', 'action', 'formaction'].forEach(function (name) {
				if (node.hasAttribute(name) && !/^([a-z][a-z\d+.-]*:|\/|#)/i.test(node.getAttribute(name))) {
					node.setAttribute(name, new URL(node.getAttribute(name), url).href);
				}
			});
			if (node.nodeName === 'FORM' && !node.hasAttribute('action')) {
				node.setAttribute('action', url);
			}
		});
	}

	function announce(refused) {
		document.dispatchEvent(new CustomEvent('kit:update', { detail: { refused: refused || null } }));
	}

	function wrongIn(root) {
		return Array.from(root.getElementsByTagName('*')).find(function (node) {
			return node.getAttribute('aria-invalid') === 'true';
		});
	}

	// Отказ целой группы полей или сегментов: сама она фокуса не берёт — его получает её первый ввод.
	function showWrong(root) {
		var wrong = wrongIn(root);
		if (wrong && !wrong.matches('input, select, textarea')) {
			wrong = wrongIn(wrong) || Array.from(wrong.querySelectorAll('input, select, textarea')).find(function (control) {
				return !control.disabled && control.type !== 'hidden' && (control.type !== 'radio' || control.checked);
			}) || wrong.querySelector('input:enabled');
		}
		if (wrong) {
			wrong.focus();
		}
	}

	function dialogsOf(root) {
		return Array.from(root.getElementsByTagName('dialog')).filter(function (dialog) {
			return dialog.hasAttribute('data-modal');
		});
	}

	// Открытые окна — как в ответе. Окно, из которого листали или где отказали, остаётся, даже
	// если сервер напечатал его закрытым: он не знает, что его открыли на месте.
	function settleDialogs(own, stays, all) {
		var opened = dialogsOf(printed.body).filter(function (dialog) { return dialog.hasAttribute('open'); });
		var lives = opened.map(function (dialog) { return liveOf.get(dialog); });
		dialogsOf(document).forEach(function (dialog) {
			if (!dialog.open || lives.includes(dialog) || (dialog === own && stays)) {
				return;
			}
			if (dialog === own || all || lives.length) {
				dialog.close();
			}
		});
		lives.forEach(function (dialog) {
			if (!dialog.open) {
				dialog.setAttribute('open', ''); // модальным его сделает диалог.js по kit:update
			}
		});
	}

	function mark(more) {
		try {
			history.replaceState(Object.assign({}, history.state, { kit: true, scroll: window.scrollY }, more), '');
		} catch (error) { /* браузер ограничил частоту — «Назад» откроет страницу сверху */ }
	}

	// Адрес вкладки: переход — новая запись истории. Отбор по мере набора — одна запись на весь набор.
	function goTo(url, typing) {
		var again = typing && history.state && history.state.typing;
		if (bare(url) === bare(location.href)) {
			mark({ typing: Boolean(again) });
			return;
		}
		if (again) {
			history.replaceState({ kit: true, typing: true }, '', url);
		} else {
			mark();
			history.pushState({ kit: true, typing: Boolean(typing) }, '', url);
		}
		moved = true;
	}

	/* --- поездка: запрос, ответ, запасной путь --- */

	// { url, body, type, form, button, source, travel, typing, scroll } — body есть только у отправки
	var running = new Map();       // форма или ссылка → её поездка: повторное нажатие второй не начнёт
	var edited = new WeakSet();    // формы, в которых что-то изменили, пока шёл запрос
	var again = new Map();         // форма → кнопка: отправить ещё раз, когда вернётся прежняя
	var byBrowser = new WeakSet(); // формы, которые сейчас отправляет сам браузер
	var line = Promise.resolve();  // отправки идут по одной, в том порядке, в каком нажимали
	var loading = null;            // идущий переход: новый его отменяет
	var hops = 0;                  // сколько было переходов: ответ для покинутой страницы не нужен

	function isLate(trip) {
		return trip.hop !== hops || Boolean(trip.stop && trip.stop.signal.aborted);
	}

	function start(trip) {
		if (loading) {
			loading.abort();
			loading = null;
		}
		if (trip.source) {
			running.set(trip.source, trip);
			trip.source.setAttribute('aria-busy', 'true');
			edited.delete(trip.source);
		}
		if (trip.post) {
			trip.hop = hops;
			line = line.then(function () { return run(trip); });
		} else {
			trip.stop = loading = new AbortController();
			trip.hop = hops += 1;
			run(trip);
		}
	}

	function run(trip) {
		if (isLate(trip)) {
			finish(trip);
			return null;
		}
		return fetch(trip.url, {
			method: trip.post ? 'POST' : 'GET',
			headers: Object.assign({ Accept: 'text/html' }, trip.type ? { 'Content-Type': trip.type } : {}),
			body: trip.body,
			signal: trip.stop ? trip.stop.signal : undefined
		}).then(function (response) {
			trip.response = response;
			if (isLate(trip) || response.status === 204) {
				return null;
			}
			if (!/text\/html/i.test(response.headers.get('Content-Type') || '')) {
				return leave(trip);
			}
			return response.text().then(function (text) {
				trip.text = text;
				return isLate(trip) ? null : arrive(trip, response, parse(text));
			});
		}).catch(function (error) {
			if (!isLate(trip)) {
				if (trip.response) {
					window.console.error(error);
				}
				leave(trip, true);
			}
		}).then(function () { finish(trip); });
	}

	function finish(trip) {
		var source = trip.source;
		if (!source || running.get(source) !== trip) {
			return;
		}
		running.delete(source);
		source.removeAttribute('aria-busy');
		if (again.has(source)) {
			var button = again.get(source);
			again.delete(source);
			if (source.isConnected) {
				source.requestSubmit(button && button.isConnected ? button : null);
			}
		}
	}

	// Запасной путь — как без скрипта. Отправка, которую сервер исполнил, второй раз не уходит.
	function leave(trip, broken) {
		var response = trip.response;
		if (trip.travel) {
			location.reload();
		} else if (!trip.post) {
			location.assign(trip.url);
		} else if (!response || !(response.ok || response.redirected)) {
			byBrowser.add(trip.form);
			trip.form.requestSubmit(trip.button && trip.button.form === trip.form ? trip.button : null);
		} else if (trip.text) {
			// страница уже пришла, и сообщение о сделанном — в ней: она встаёт вместо этой целиком
			if (response.redirected) {
				mark();
				history.pushState(null, '', response.url);
			}
			document.open();
			document.write(trip.text);
			document.close();
		} else if (response.redirected) {
			location.assign(response.url);
		} else if (broken) {
			location.reload();
		} else {
			return response.blob().then(function (file) { save(file, response); });
		}
		return null;
	}

	// Файл в ответ на отправку: скачивается либо открывается, как решил бы браузер.
	function save(file, response) {
		var about = response.headers.get('Content-Disposition') || '';
		var name = /filename\*=(?:UTF-8'[^']*')?([^;]+)/i.exec(about) || /filename="?([^";]+)/i.exec(about);
		var anchor = document.createElement('a');
		anchor.href = URL.createObjectURL(file);
		if (/^\s*attachment/i.test(about)) {
			try {
				anchor.download = name ? decodeURIComponent(name[1]) : '';
			} catch (error) {
				anchor.download = name[1];
			}
		}
		anchor.click();
		window.setTimeout(function () { URL.revokeObjectURL(anchor.href); }, 60000);
	}

	// Та же форма в ответе: отказ печатает её снова, а страница «нет доступа» — нет.
	function formsLike(form, next, url) {
		var path = new URL(form.getAttribute('action') || '', location.href).pathname;
		return Array.from(next.forms).filter(function (one) {
			return (ownId(form) && one.id === form.id)
				|| new URL(one.getAttribute('action') || '', url).pathname === path;
		});
	}

	function arrive(trip, response, next) {
		var form = trip.form;
		var dialog = trip.source ? (trip.button || trip.source).closest('dialog') : null;
		var twin = dialog && next.getElementById(dialog.id);
		var here = twin && twin.hasAttribute('open'); // сервер снова напечатал это окно открытым
		var refused = trip.post && !response.ok && !response.redirected;
		var twins = trip.post ? formsLike(form, next, response.url) : [];
		if (isStrange(next) || (refused && !here && !twins.length)) {
			return leave(trip);
		}

		// отметка, которая сохраняется сразу, после отказа возвращается: в базе она прежняя
		var forced = function (control) {
			return refused && control.form === form && !edited.has(form) && control.hasAttribute('data-autosubmit');
		};
		var reset = function () {
			// сохранённая форма — как её напечатал сервер; изменили, пока шёл запрос, — не трогаем
			if (trip.post && !refused && form.isConnected && !edited.has(form)) {
				HTMLFormElement.prototype.reset.call(form);
			}
		};

		if (dialog && guests.has(dialog)) {
			if (here) {
				resolveAddresses(twin, response.url);
				settleIn(twin);
				refused = refused || Boolean(wrongIn(twin));
				ids = { was: response.url, now: response.url };
				update(guests.get(dialog), twin, dialog, { fresh: false, forced: forced, after: reset });
				guests.set(dialog, twin);
				announce(refused ? form : null);
				if (refused) {
					showWrong(dialog);
				}
				return null;
			}
			dialog.close();
		}

		var target = trip.travel ? location.href : trip.post && !response.redirected ? location.href
			: response.url + (trip.post ? '' : new URL(trip.url).hash);
		var fresh = pathOf(target) !== pathOf(shown);
		ids = { was: shown, now: response.url };
		if (!trip.travel) {
			goTo(target, trip.typing);
		}
		if (bare(response.url) !== bare(location.href)) {
			resolveAddresses(next.body, response.url);
		}
		refused = refused || twins.some(wrongIn); // страница с ошибками бывает и с кодом 200

		if (!printed) {
			snapshot();
		}
		document.title = next.title;
		var tokens = Array.from(document.head.children).find(isTokens);
		var fetched = Array.from(next.head.children).find(isTokens);
		if (tokens && fetched && tokens.textContent !== fetched.textContent) {
			tokens.textContent = fetched.textContent;
		}
		var was = printed;
		printed = { html: next.documentElement, body: next.body };
		update(was.body, next.body, document.body, {
			fresh: fresh,
			forced: function (control) {
				return fresh || forced(control) || (trip.travel && control.form && isGet(control.form));
			},
			after: function () {
				setAttributes(was.html, next.documentElement, document.documentElement);
				reset();
			}
		});
		shown = bare(location.href);
		settleDialogs(dialog, twin && (refused || !trip.post), trip.travel || fresh);
		announce(refused ? form : null);

		if (refused) {
			showWrong(form.isConnected ? form : document.body);
		} else if (trip.travel) {
			window.scrollTo({ top: trip.scroll || 0, behavior: 'instant' });
		} else if (location.hash && !trip.post) {
			var anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
			if (anchor) {
				anchor.scrollIntoView();
			}
		} else if (fresh) {
			window.scrollTo({ top: 0, behavior: 'instant' });
		}
		return null;
	}

	/* --- окно по адресу --- */

	// Окна на странице нет: оно приходит со страницы по адресу ссылки и живёт, пока открыто.
	function openByAddress(anchor) {
		var id = anchor.getAttribute('data-dialog-open');
		anchor.setAttribute('data-quiet', ''); // занятость у неё с этого раза видна, как у всех таких ссылок
		running.set(anchor, {});
		anchor.setAttribute('aria-busy', 'true');
		fetch(anchor.href, { headers: { Accept: 'text/html' } }).then(function (response) {
			return response.ok ? response.text().then(function (text) {
				var next = parse(text);
				var dialog = next.getElementById(id);
				if (!dialog || dialog.nodeName !== 'DIALOG' || isStrange(next)) {
					throw new Error('нет окна ' + id);
				}
				if (!document.getElementById(id)) {
					receive(dialog, response.url);
				}
			}) : Promise.reject(new Error(String(response.status)));
		}).catch(function () {
			location.assign(anchor.href);
		}).then(function () {
			running.delete(anchor);
			anchor.removeAttribute('aria-busy');
		});
	}

	// Чужое окно закрывается на месте: адрес вкладки не менялся, а само окно после закрытия убирают.
	function settleIn(dialog) {
		dialog.removeAttribute('data-close-href');
		dialog.removeAttribute('data-close-leave');
	}

	function receive(dialog, url) {
		resolveAddresses(dialog, url);
		settleIn(dialog);
		dialog.setAttribute('open', '');
		var live = graft(dialog);
		guests.set(live, dialog);
		live.addEventListener('close', function () {
			Promise.allSettled(live.getAnimations().map(function (animation) { return animation.finished; }))
				.then(function () { live.remove(); });
		});
		document.body.append(live);
		announce();
	}

	/* --- что начинает поездку --- */

	function isGet(form) {
		return (form.getAttribute('method') || 'get').toLowerCase() !== 'post';
	}

	// Куда и с чем уходит форма: у кнопки бывают свои адрес, метод и кодировка.
	function tripOf(form, button) {
		var read = function (name) {
			return (button && button.getAttribute('form' + name)) || form.getAttribute(name) || '';
		};
		var data = new FormData(form, button);
		var url = new URL(read('action') || location.href, location.href);
		var trip = { source: form, form: form, button: button, post: read('method').toLowerCase() === 'post' };
		if (trip.post && /multipart/i.test(read('enctype'))) {
			trip.body = data;
		} else {
			// как у браузера: от файла — имя, перевод строки — CRLF, в заголовке нет charset
			var pairs = Array.from(data).map(function (one) {
				var value = one[1] instanceof File ? one[1].name : one[1];
				return [one[0], value.replace(/\r\n?|\n/g, '\r\n')];
			});
			var text = new URLSearchParams(pairs).toString();
			if (trip.post) {
				trip.body = text;
				trip.type = 'application/x-www-form-urlencoded';
			} else {
				url.search = text;
				url.hash = '';
			}
		}
		trip.url = url.href;
		return trip;
	}

	function isOurs(url) {
		return new URL(url, location.href).origin === location.origin;
	}

	// Слушаем окно, а не документ: обработчики приложения на документе уже сказали своё слово.
	window.addEventListener('submit', function (event) {
		var form = event.target;
		var button = event.submitter;
		if (byBrowser.delete(form) || event.defaultPrevented || !form.hasAttribute('data-quiet')
			|| form.hasAttribute('target') || (button && button.hasAttribute('formtarget'))) {
			return;
		}
		var trip = tripOf(form, button);
		if (!isOurs(trip.url) || /dialog/i.test((button && button.getAttribute('formmethod')) || form.getAttribute('method'))) {
			return;
		}
		event.preventDefault();
		window.clearTimeout(typing);
		var going = running.get(form);
		if (going && going.post) {
			if (edited.has(form)) { // после первой отправки форму изменили — уйдёт и вторая
				again.set(form, button);
			}
		} else if (!going || going.url !== trip.url) {
			start(trip);
		}
	});

	window.addEventListener('click', function (event) {
		var anchor = event.target.closest && event.target.closest('a');
		var id = anchor && anchor.getAttribute('data-dialog-open');
		if (!anchor || !(id || anchor.hasAttribute('data-quiet')) || !anchor.href || event.defaultPrevented || event.button !== 0 || anchor.target || anchor.hasAttribute('download')
			|| event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !isOurs(anchor.href)) {
			return;
		}
		var going = running.get(anchor);
		if (id ? document.getElementById(id) : anchor.hash && bare(anchor.href) === bare(location.href)) {
			return; // окно уже на странице либо это якорь на ней же
		}
		event.preventDefault();
		if (going) {
			return;
		}
		if (id) {
			openByAddress(anchor);
		} else {
			start({ url: anchor.href, source: anchor });
		}
	});

	// Форму изменили, пока шёл её запрос. Перетащенный файл сообщает о себе только словом change.
	['input', 'change'].forEach(function (name) {
		document.addEventListener(name, function (event) {
			if (running.has(event.target.form)) {
				edited.add(event.target.form);
			}
		});
	});

	// Строка поиска и форма отбора (data-quiet="search") отбирают по мере набора: через 0,4 с после
	// последней буквы или выбора.
	var typing = 0;

	document.addEventListener('input', function (event) {
		var form = event.target.form;
		if (!form || form.getAttribute('data-quiet') !== 'search') {
			return;
		}
		window.clearTimeout(typing);
		typing = window.setTimeout(function () {
			if (!form.isConnected) {
				return;
			}
			var trip = tripOf(form, null);
			var going = running.get(form);
			trip.typing = true;
			if (bare(trip.url) !== bare(going ? going.url : location.href)) {
				start(trip);
			}
		}, 400);
	});

	/* --- «Назад» и «Вперёд» --- */

	window.addEventListener('popstate', function (event) {
		var state = event.state;
		if (bare(location.href) === shown || !(state ? state.kit : moved)) {
			return; // сменился только якорь либо запись сделало приложение
		}
		start({ url: location.href, travel: true, scroll: state && state.scroll });
	});

	var scrolled = 0;
	window.addEventListener('scroll', function () {
		if (history.state && history.state.kit) {
			window.clearTimeout(scrolled);
			scrolled = window.setTimeout(function () {
				if (!loading) {
					mark();
				}
			}, 200);
		}
	}, { passive: true });

	// Лист, который напечатал сервер, запоминается до того, как остальные скрипты его изменят.
	if (document.querySelector('[data-quiet]') || Array.from(document.links).some(function (anchor) {
		return anchor.hasAttribute('data-dialog-open');
	})) {
		snapshot();
	}
})();
