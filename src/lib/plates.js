/**
 * The plates on the bar, as OWLCMS puts them (PlatesElement.java). Browser and server safe.
 */

const LIGHT_BARS = {
	5: { barColor: 'purple', barTint: '#8a4baf' },
	10: { barColor: 'limegreen', barTint: '#3da65a' },
	15: { barColor: 'yellow', barTint: '#d8b238' },
	20: {}
};
// typically 15 lb or 7 kg
const OTHER_BAR = { barColor: '#7a4b26', barTint: '#7a4b26' };

/**
 * The parts to draw, from the middle of the bar to its end.
 * @param {number} weight the total weight
 * @param {number} barWeight
 * @param {object} platform the number of pairs of each plate (nbL_25...) and of collars, and useCollars
 * @param {boolean} [lightBar] whether the bar has the color of its weight
 * @returns {Array<{ class: string, barColor?: string, barTint?: string }>}
 */
export function computePlates(weight, barWeight, platform, lightBar = false) {
	if (!platform || !(weight > 0) || weight < barWeight) return [];
	const bar = lightBar ? LIGHT_BARS[barWeight] || OTHER_BAR : {};
	const parts = [{ class: 'bar', ...bar }, { class: 'barInner', ...bar }];
	let remaining = weight - barWeight;
	const useCollar = platform.useCollars !== false && platform.nbC_2_5 > 0 && remaining >= 5;
	// the collar is put after the plates of 2.5 kg or more
	if (useCollar) remaining -= 5;
	const withoutCollar = remaining;

	const add = (name, pairWeight) => {
		for (let count = platform[`nb${name}`] || 0; count > 0 && remaining >= pairWeight; count--) {
			parts.push({ class: name });
			remaining -= pairWeight;
		}
	};
	add('L_25', 50);
	add('L_20', 40);
	add('L_15', 30);
	add('L_10', 20);
	// the large 5 and 2.5 are only used when there is no other large plate
	if (remaining === withoutCollar) add('L_5', 10);
	if (remaining === withoutCollar) add('L_2_5', 5);
	add('S_5', 10);
	add('S_2_5', 5);
	if (useCollar) parts.push({ class: 'C_2_5' });
	add('S_2', 4);
	add('S_1_5', 3);
	add('S_1', 2);
	add('S_0_5', 1);

	parts.push({ class: 'barOuter', ...bar });
	return parts;
}

/** the size of the bar, for the 3D drawing */
export const barSize = (barWeight) => (barWeight >= 20 ? { sleeveMm: 415, barMm: 28 } : { sleeveMm: 320, barMm: 25 });

/** The drawing, for the style sheet of OWLCMS (plates.css): see AbstractAttemptBoard.buildPlatesHtml */
export function platesHtml(weight, barWeight, platform, { lightBar = false, threeD = true } = {}) {
	const parts = computePlates(weight, barWeight, platform, lightBar);
	if (parts.length === 0) return '';
	// with plates, the last one shows its hole
	if (parts.length > 3) parts.splice(-1, 0, { class: 'bore-hole' });
	const labels = parts.map(({ class: name, barColor, barTint }, index) => {
		const plate = /^[LS]_/.test(name) ? ' plate' : '';
		const color = barColor ? `background-color:${barColor};--bar-tint:${barTint};` : '';
		return `<label class="${name}${plate}" style="--stack-order:${index + 1};align-self:center;${color}"></label>`;
	});
	const { sleeveMm, barMm } = barSize(barWeight);
	return `<plates-element class="loadChart dark${threeD ? ' threeD' : ''}" style="display:flex;font-size:3.3vh;--sleeve-mm:${sleeveMm};--bar-mm:${barMm}">${labels.join('')}</plates-element>`;
}
