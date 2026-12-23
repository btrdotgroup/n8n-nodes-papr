import type { IDataObject } from 'n8n-workflow';

export const PHONE_MESSAGE =
	"Add the recipient's 10 digit mobile number. Landlines are not accepted.";

const REQUIRED_MESSAGES: Record<string, string> = {
	name: "Add the recipient's name.",
	house_number: "Add the recipient's house, flat or office number.",
	building: "Add the recipient's building or society name.",
	area: "Add the recipient's street or area.",
	city: "Add the recipient's city.",
	state: "Add the recipient's state.",
	pincode: "Add the recipient's 6 digit PIN code.",
};

export function normalizeIndianMobile(raw: unknown): string | null {
	let digits = String(raw ?? '').replace(/[\s\-().]/g, '');
	if (digits.startsWith('+91')) digits = digits.slice(3);
	else if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
	else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
	return /^[6-9][0-9]{9}$/.test(digits) ? digits : null;
}

export function recipientProblems(recipient: IDataObject): string[] {
	const problems = Object.keys(REQUIRED_MESSAGES)
		.filter((key) => !recipient[key])
		.map((key) => REQUIRED_MESSAGES[key]);
	if (!normalizeIndianMobile(recipient.phone)) problems.unshift(PHONE_MESSAGE);
	const pincode = recipient.pincode as string | undefined;
	if (pincode && !/^[1-9][0-9]{5}$/.test(pincode)) problems.push(REQUIRED_MESSAGES.pincode);
	return problems;
}
