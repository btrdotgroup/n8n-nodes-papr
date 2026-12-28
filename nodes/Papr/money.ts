import type { IDataObject } from 'n8n-workflow';

const PAISE_SUFFIX = '_paise';

const inr = new Intl.NumberFormat('en-IN', {
	style: 'currency',
	currency: 'INR',
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

export const AMOUNTS_NOTE =
	'Money fields ending in _paise are whole paise, not rupees (100 paise = ₹1). Each has _rupees and _formatted next to it (e.g. 4400 paise is 44 rupees, ₹44.00): quote those';

function convert(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(convert);
	if (value === null || typeof value !== 'object') return value;
	return withRupeeFields(value as IDataObject);
}

export function withRupeeFields(data: IDataObject): IDataObject {
	const out: IDataObject = {};
	for (const [key, value] of Object.entries(data)) {
		out[key] = convert(value) as IDataObject[keyof IDataObject];
		if (!key.endsWith(PAISE_SUFFIX) || typeof value !== 'number' || !Number.isInteger(value)) continue;
		const name = key.slice(0, -PAISE_SUFFIX.length);
		out[`${name}_rupees`] = value / 100;
		out[`${name}_formatted`] = inr.format(value / 100);
	}
	return out;
}
