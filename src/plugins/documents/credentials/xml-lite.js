/**
 * Minimal XML reader for the parts of an XLSX file.
 *
 * Office Open XML parts are well-formed, have no DTD and use a small set of
 * entities, so a small tokenizer is enough. Element names are stored without
 * their namespace prefix (`xdr:from` becomes `from`); attribute names keep
 * their prefix (`r:id`).
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(text) {
	if (!text.includes('&')) return text;
	return text.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (match, code) => {
		if (code[0] === '#') {
			const value = code[1] === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
			return String.fromCodePoint(value);
		}
		return ENTITIES[code] ?? match;
	});
}

function localName(name) {
	const colon = name.indexOf(':');
	return colon >= 0 ? name.slice(colon + 1) : name;
}

const ATTRIBUTE_RE = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;

function parseAttributes(source) {
	const attrs = {};
	for (const match of source.matchAll(ATTRIBUTE_RE)) {
		attrs[match[1]] = decodeEntities(match[3] ?? match[4] ?? '');
	}
	return attrs;
}

/**
 * Parse an XML document.
 * @param {string} xml
 * @returns {{name: string, attrs: object, children: Array, text: string}} root element
 */
export function parseXml(xml) {
	const root = { name: '#document', attrs: {}, children: [], text: '' };
	const stack = [root];
	let pos = 0;

	while (pos < xml.length) {
		const lt = xml.indexOf('<', pos);
		if (lt < 0) break;
		if (lt > pos) {
			stack[stack.length - 1].text += decodeEntities(xml.slice(pos, lt));
		}

		if (xml.startsWith('<?', lt)) {
			pos = xml.indexOf('?>', lt) + 2;
		} else if (xml.startsWith('<!--', lt)) {
			pos = xml.indexOf('-->', lt) + 3;
		} else if (xml.startsWith('<![CDATA[', lt)) {
			const end = xml.indexOf(']]>', lt);
			stack[stack.length - 1].text += xml.slice(lt + 9, end);
			pos = end + 3;
		} else if (xml.startsWith('<!', lt)) {
			pos = xml.indexOf('>', lt) + 1;
		} else if (xml[lt + 1] === '/') {
			stack.pop();
			pos = xml.indexOf('>', lt) + 1;
		} else {
			const gt = xml.indexOf('>', lt);
			const selfClosing = xml[gt - 1] === '/';
			const body = xml.slice(lt + 1, selfClosing ? gt - 1 : gt);
			const nameEnd = body.search(/\s|$/);
			const element = {
				name: localName(body.slice(0, nameEnd)),
				attrs: parseAttributes(body.slice(nameEnd)),
				children: [],
				text: ''
			};
			stack[stack.length - 1].children.push(element);
			if (!selfClosing) stack.push(element);
			pos = gt + 1;
		}
	}

	return root.children[0] || root;
}

/** First child element with the given local name. */
export function child(element, name) {
	return element?.children.find((c) => c.name === name) || null;
}

/** All child elements with the given local name. */
export function childrenNamed(element, name) {
	return element ? element.children.filter((c) => c.name === name) : [];
}

/** Follow a path of child names, e.g. path(xf, 'alignment'). */
export function path(element, ...names) {
	let current = element;
	for (const name of names) {
		current = child(current, name);
		if (!current) return null;
	}
	return current;
}

/** Depth-first search for all descendants with the given local name. */
export function descendants(element, name, found = []) {
	if (!element) return found;
	for (const c of element.children) {
		if (c.name === name) found.push(c);
		descendants(c, name, found);
	}
	return found;
}

/** Concatenated text of an element and its descendants. */
export function textContent(element) {
	if (!element) return '';
	return element.text + element.children.map(textContent).join('');
}
