/**
 * Data visible to credential template expressions.
 *
 * Builds, from the tracker database, the objects named in the templates:
 * - athlete (jx:each items="athletes"), coach (items="coaches"), to (items="tos")
 * - competition
 * - t("Key"): translation in the document language
 * - logo("name"): picture from local/logos/<name> (any image extension)
 * - img("name"): picture from local/img/<name> (any image extension)
 *
 * Property names follow the OWLCMS templates: athlete.fixedName, athlete.team
 * (team name), athlete.group (session, prints as its name) with
 * localizedStartDay and localizedStartHour, athlete.membershipId, ...
 *
 * Each person also has two images, looked up only when a template uses them:
 * - picture: local/pictures/<membershipId> (officials: <federationId>)
 * - flag: local/flags/<team> (officials: <federation>)
 */

import fs from 'fs';
import path from 'path';
import { getFlagUrl, getLogoUrl, getPictureUrl } from '@owlcms/tracker-core/utils';
import { competitionHub } from '$lib/server/competition-hub.js';
import { toDate, toLocaleTag } from './filters.js';

/** Value of the picture and flag properties and of logo() and img(): an image to draw in the cell. */
export class ImageValue {
	constructor(url) {
		this.url = url || null;
	}

	toString() {
		return '';
	}
}

const IMAGE_EXTENSIONS = ['.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp'];

/** URL of local/img/<name>.<extension> (name and extension compared without case), or null. */
function getImgUrl(name) {
	const baseDir = competitionHub.getLocalFilesDir ? competitionHub.getLocalFilesDir() : path.join(process.cwd(), 'local');
	const prefix = (competitionHub.getLocalUrlPrefix ? competitionHub.getLocalUrlPrefix() : '/local').replace(/\/$/, '');
	const wanted = String(name).toLowerCase();
	try {
		const file = fs
			.readdirSync(path.join(baseDir, 'img'), { withFileTypes: true })
			.find((entry) => entry.isFile() && IMAGE_EXTENSIONS.includes(path.extname(entry.name).toLowerCase()) && path.parse(entry.name).name.toLowerCase() === wanted);
		return file ? `${prefix}/img/${file.name}` : null;
	} catch {
		return null;
	}
}

function formatMessage(pattern, ...args) {
	return String(pattern).replace(/\{(\d+)\}/g, (match, index) => args[Number(index)] ?? '');
}

/** Same rule as OWLCMS: capitalize the parts of first names typed in uppercase. */
function fixFirstName(firstName, locale) {
	if (/^\p{Lu}{2}$/u.test(firstName)) return firstName;
	return firstName
		.split(/\s+/)
		.map((spacePart, index) => {
			if (index > 0 && /^(II|III|IV)$/i.test(spacePart)) return spacePart.toUpperCase();
			return spacePart
				.split('-')
				.map((part) => {
					if (!part) return part;
					const [first, ...rest] = Array.from(part);
					let remainder = rest.join('');
					if (part === part.toLocaleUpperCase(locale)) remainder = remainder.toLocaleLowerCase(locale);
					return first.toLocaleUpperCase(locale) + remainder;
				})
				.join('-');
		})
		.join(' ');
}

function personNames(person, translate, locale) {
	const lastName = (person.lastName || '').trim();
	const firstName = (person.firstName || '').trim();
	const upperLastName = lastName.toLocaleUpperCase(locale);
	const fixedFirstName = fixFirstName(firstName, locale);
	const join = (key, last, first) => (last && first ? formatMessage(translate(key), last, first) : last || first);
	return {
		fullName: person.fullName || join('FullNameFormat', upperLastName, firstName),
		fixedName: join('AbbreviatedNameFormat', upperLastName, fixedFirstName)
	};
}

/** Add the lazily resolved picture and flag properties to a person. */
function withImages(person, pictureId, flagName) {
	let picture;
	let flag;
	return Object.defineProperties(person, {
		picture: {
			get: () => (picture ??= new ImageValue(pictureId ? getPictureUrl({ athleteId: String(pictureId) }) : null)),
			enumerable: true
		},
		flag: {
			get: () => (flag ??= new ImageValue(flagName ? getFlagUrl({ teamName: String(flagName) }) : null)),
			enumerable: true
		}
	});
}

function sessionValue(session, locale) {
	const start = toDate(session?.competitionTime);
	const name = session?.name || '';
	return {
		...(session || {}),
		name,
		description: session?.description || '',
		platform: session?.platformName || '',
		localizedStartDay: start ? new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(start) : '',
		localizedStartHour: start ? new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(start) : '',
		toString: () => name
	};
}

/**
 * Build the expression variables shared by all badges, and the lists of people.
 * @param {object} database - competitionHub.getDatabaseState()
 * @param {object} translations - key -> text for the document language
 * @param {string} language - document language (e.g. "fr_CA")
 */
export function buildCredentialContext(database, translations, language) {
	const locale = toLocaleTag(language);
	const translate = (key) => translations?.[key] ?? key;
	const teamNames = new Map((database.teams || []).map((team) => [team.id, team.name]));
	const teamName = (team) => (typeof team === 'number' ? teamNames.get(team) || '' : team || '');
	const sessions = new Map((database.sessions || []).map((session) => [session.name, sessionValue(session, locale)]));
	const noSession = sessionValue(null, locale);

	const athletes = (database.athletes || []).map((athlete) => {
		const person = {
			...athlete,
			...personNames(athlete, translate, locale),
			team: teamName(athlete.team),
			membershipId: athlete.membership || '',
			group: sessions.get(athlete.sessionName || athlete.group) || noSession
		};
		return withImages(person, person.membershipId, person.team);
	});

	const coaches = (database.coaches || []).map((coach) => {
		const person = {
			...coach,
			...personNames(coach, translate, locale),
			team: teamName(coach.team),
			membershipId: coach.membershipId || coach.membership || ''
		};
		return withImages(person, person.membershipId, person.team);
	});

	const tos = (database.technicalOfficials || []).map((official) => {
		const person = {
			...official,
			...personNames(official, translate, locale),
			translatedRole: official.accreditationRole ? translate(`AccreditationRole.${official.accreditationRole}`) : ''
		};
		return withImages(person, person.federationId, person.federation);
	});

	return {
		lists: { athletes, coaches, tos },
		variables: {
			competition: { ...(database.competition || {}) },
			t: translate,
			logo: (name) => new ImageValue(name ? getLogoUrl({ teamName: String(name) }) : null),
			img: (name) => new ImageValue(name ? getImgUrl(name) : null)
		}
	};
}
