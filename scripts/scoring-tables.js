#!/usr/bin/env node

/**
 * Copies the tables that OWLCMS uses for Q-Youth, Robi and the scores by category to src/lib/server/scoring-tables.json.
 * Run it when OWLCMS changes one of these files, for example after new world records for Robi.
 *
 *   node scripts/scoring-tables.js                      uses the OWLCMS repository in ../../owlcms_70
 *   OWLCMS_DIR=<folder> node scripts/scoring-tables.js
 */

import { writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import ExcelJS from 'exceljs';

const TRACKER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RESOURCES = join(process.env.OWLCMS_DIR || resolve(TRACKER, '../../owlcms_70'), 'owlcms/src/main/resources');

async function sheets(file) {
	const workbook = new ExcelJS.Workbook();
	await workbook.xlsx.readFile(join(RESOURCES, file));
	return workbook.worksheets.map((sheet) => {
		const rows = [];
		sheet.eachRow((row) => rows.push(Array.from(row.values).slice(1).map((value) => value?.result ?? value)));
		return rows;
	});
}

/** Q-Youth: a row for each kg of body weight from 30, a column for each age from 8. OWLCMS has them in single precision. */
async function ageFactors() {
	const factors = {};
	for (const [, ...rows] of (await sheets('ageFactors/ageFactors.xlsx')).slice(0, 2)) {
		for (const [gender, , ...values] of rows) (factors[gender.toUpperCase()] ??= []).push(values.map((value) => Number(Math.fround(value).toPrecision(8))));
	}
	return factors;
}

/** Robi: the world records of the total, as [maximum weight, record] or [maximum weight, senior record, junior record] */
async function robiRecords() {
	const records = { youth: { M: new Map(), F: new Map() }, senior: { M: new Map(), F: new Map() } };
	for (const [header, ...rows] of await sheets('robi/RobiCategories.xlsx')) {
		for (const values of rows) {
			const row = Object.fromEntries(header.map((name, index) => [name, values[index]]));
			if (row.Federation !== 'IWF' || row.RecordName !== 'World' || row.Lift !== 'Total') continue;
			const maximum = String(row.bwUpper).startsWith('>') ? 999 : Number(row.bwUpper);
			const byWeight = records[row.AgeGroup === 'Youth' ? 'youth' : 'senior'][row['M/F']];
			if (!byWeight.has(maximum)) byWeight.set(maximum, [maximum, 0, ...(row.AgeGroup === 'Youth' ? [] : [0])]);
			byWeight.get(maximum)[row.AgeGroup === 'JR' ? 2 : 1] = Math.round(Number(row.Record));
		}
	}
	const sorted = (byWeight) => [...byWeight.values()].filter(([, record]) => record > 0).sort((a, b) => a[0] - b[0]);
	return Object.fromEntries(Object.entries(records).map(([group, { M, F }]) => [group, { M: sorted(M), F: sorted(F) }]));
}

/** The maximum weights of the senior categories, used when the competition has no SR age group */
async function seniorCategories() {
	const [[, ...rows]] = await sheets('iwf/IWFCategories.xlsx');
	const maximums = (gender) => rows.filter((row) => row[1] === gender && row[3] === 1).map((row) => row[2]).sort((a, b) => a - b);
	return { M: maximums('M'), F: maximums('F') };
}

const file = join(TRACKER, 'src/lib/server/scoring-tables.json');
const tables = { ageFactors: await ageFactors(), robi: await robiRecords(), seniorCategories: await seniorCategories() };
writeFileSync(file, `${JSON.stringify(tables)}\n`);
console.log(`${file} written`);
