const CLIP_PATHS = {
	goodLift: 'good-lift',
	noLift: 'no-lift',
	newRecord: 'new-record'
};

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function effectivePort(url) {
	if (url.port) return url.port;
	return url.protocol === 'https:' ? '443' : '80';
}

function matchesOwlcmsOrigin(candidate, target) {
	if (candidate.origin === target.origin) return true;
	return candidate.protocol === target.protocol
		&& effectivePort(candidate) === effectivePort(target)
		&& LOOPBACK_HOSTS.has(candidate.hostname.toLowerCase())
		&& LOOPBACK_HOSTS.has(target.hostname.toLowerCase());
}

function toProxyPath(pathname, search = '', hash = '') {
	const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
	if (normalizedPath === '/proxy' || normalizedPath.startsWith('/proxy/')) {
		return `${normalizedPath}${search}${hash}`;
	}
	return `/proxy${normalizedPath}${search}${hash}`;
}

export function resolveCelebrationScoreboardUrl(value, owlcmsTarget) {
	const source = String(value || '').trim();
	if (!source) return '';

	let parsedTarget = null;
	try {
		const target = new URL(String(owlcmsTarget || '').trim());
		if (target.protocol === 'http:' || target.protocol === 'https:') {
			parsedTarget = target;
		}
	} catch {
		parsedTarget = null;
	}

	try {
		const absolute = new URL(source);
		if (absolute.protocol !== 'http:' && absolute.protocol !== 'https:') {
			return '';
		}
		if (parsedTarget && matchesOwlcmsOrigin(absolute, parsedTarget)) {
			return toProxyPath(absolute.pathname, absolute.search, absolute.hash);
		}
		return absolute.toString();
	} catch {
		// Relative paths are proxied through Tracker to the OWLCMS server feeding it.
	}

	if (/^[a-z][a-z\d+.-]*:/i.test(source) || /^[/\\]{2}/.test(source)) {
		return '';
	}

	if (!parsedTarget) return '';

	try {
		const resolved = new URL(source, `${parsedTarget.origin}/`);
		return toProxyPath(resolved.pathname, resolved.search, resolved.hash);
	} catch {
		return '';
	}
}

export function buildCelebrationsMediaUrls(source) {
	if (!source) return {};

	return Object.fromEntries(
		Object.entries(CLIP_PATHS).map(([clip, path]) => [clip, `/api/celebrations-media/${source}/${path}`])
	);
}

export function resolveCelebrationVideoUrl(clip, options = {}, localMediaUrls = {}) {
	if (Object.keys(localMediaUrls).length > 0) {
		return localMediaUrls[clip] || '';
	}

	if (clip === 'goodLift') return String(options.videoGoodLiftUrl || '').trim();
	if (clip === 'noLift') return String(options.videoNoLiftUrl || '').trim();
	if (clip === 'newRecord') return String(options.videoNewRecordUrl || '').trim();
	return '';
}

export function resolveVisibleDecisionVideo(displayMode, decision) {
	if (displayMode !== 'decision'
		|| decision?.visible !== true
		|| decision?.type !== 'FULL_DECISION') {
		return null;
	}

	if (decision.recordKind === 'new') {
		return 'newRecord';
	}

	if (decision.isSingleReferee) {
		return decision.ref2 === 'good' ? 'goodLift' : 'noLift';
	}

	const refereeDecisions = [decision.ref1, decision.ref2, decision.ref3];
	const goodVotes = refereeDecisions.filter((value) => value === 'good').length;
	const badVotes = refereeDecisions.filter((value) => value === 'bad').length;
	if (goodVotes === 0 && badVotes === 0) {
		return null;
	}

	return goodVotes > badVotes ? 'goodLift' : 'noLift';
}