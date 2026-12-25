import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { normalizeIndianMobile, recipientProblems } from './recipient';
import { paprList, paprRequest } from './transport';

const MAX_INLINE_BYTES = 4 * 1024 * 1024;

type Pdf = { bytes: Buffer; fileName: string };

async function readBinaryPdf(this: IExecuteFunctions, i: number): Promise<Pdf> {
	const field = this.getNodeParameter('binaryPropertyName', i) as string;
	const binary = this.helpers.assertBinaryData(i, field);
	const bytes = await this.helpers.getBinaryDataBuffer(i, field);
	return { bytes, fileName: binary.fileName ?? 'document.pdf' };
}

async function downloadPdf(this: IExecuteFunctions, i: number): Promise<Pdf> {
	const url = (this.getNodeParameter('fileUrl', i) as string).trim();
	const body = (await this.helpers.httpRequest({
		method: 'GET',
		url,
		encoding: 'arraybuffer',
		json: false,
	})) as ArrayBuffer;
	const last = new URL(url).pathname.split('/').pop() ?? '';
	return {
		bytes: Buffer.from(body),
		fileName: last.toLowerCase().endsWith('.pdf') ? decodeURIComponent(last) : 'document.pdf',
	};
}

function assertPrintable(this: IExecuteFunctions, pdf: Pdf, i: number): void {
	if (pdf.bytes.length > MAX_INLINE_BYTES) {
		throw new NodeOperationError(this.getNode(), 'The PDF is larger than 4 MB.', {
			itemIndex: i,
			description: 'Papr accepts PDFs up to 4 MB from n8n.',
		});
	}
	if (pdf.bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
		throw new NodeOperationError(this.getNode(), 'The file is not a PDF.', {
			itemIndex: i,
			description: 'Papr prints PDF files only.',
		});
	}
}

const REQUIRED_PARAMETERS: Record<string, string> = {
	name: 'recipientName',
	phone: 'recipientPhone',
	house_number: 'houseNumber',
	building: 'building',
	area: 'area',
	city: 'city',
	state: 'state',
	pincode: 'pincode',
};

const OPTIONAL_FIELDS = ['company', 'floor', 'landmark'];

function text(value: unknown): string {
	return value === undefined || value === null ? '' : String(value).trim();
}

function collectRecipient(this: IExecuteFunctions, i: number, extra: IDataObject): IDataObject {
	const recipient: IDataObject = {};
	for (const [key, parameter] of Object.entries(REQUIRED_PARAMETERS)) {
		const value = text(this.getNodeParameter(parameter, i, ''));
		if (value) recipient[key] = value;
	}
	for (const key of OPTIONAL_FIELDS) {
		const value = text(extra[key]);
		if (value) recipient[key] = value;
	}
	return recipient;
}

function recipientFrom(this: IExecuteFunctions, i: number, extra: IDataObject): IDataObject {
	const recipient = collectRecipient.call(this, i, extra);
	const problems = recipientProblems(recipient);
	if (problems.length > 0) {
		throw new NodeOperationError(this.getNode(), problems[0], {
			itemIndex: i,
			description: problems.join(' '),
		});
	}
	return { ...recipient, phone: normalizeIndianMobile(recipient.phone) };
}

export async function createSend(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const source = this.getNodeParameter('fileSource', i) as string;
	const extra = this.getNodeParameter('additionalFields', i) as IDataObject;
	const recipient = recipientFrom.call(this, i, extra);
	const pdf =
		source === 'url' ? await downloadPdf.call(this, i) : await readBinaryPdf.call(this, i);
	assertPrintable.call(this, pdf, i);

	const form = new FormData();
	form.append(
		'file',
		new Blob([new Uint8Array(pdf.bytes)], { type: 'application/pdf' }),
		(extra.fileName as string) || pdf.fileName,
	);
	form.append('recipient', JSON.stringify(recipient));
	form.append('color_mode', this.getNodeParameter('colorMode', i) as string);
	form.append('copies', String(this.getNodeParameter('copies', i)));
	if (extra.reference) form.append('reference', extra.reference as string);
	if (extra.note) form.append('note', extra.note as string);
	if (extra.save_to_address_book) form.append('save_to_address_book', 'true');

	const headers: IDataObject = { 'Idempotency-Key': idempotencyKey.call(this, i, extra) };

	return await paprRequest.call(this, 'POST', '/sends', { body: form, headers, json: false });
}

function idempotencyKey(this: IExecuteFunctions, i: number, extra: IDataObject): string {
	const chosen = text(extra.idempotencyKey);
	if (chosen) return chosen;
	return `n8n-${this.getExecutionId()}-${this.getNode().id}-${i}`;
}

export async function getSend(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const id = (this.getNodeParameter('sendId', i) as string).trim();
	return await paprRequest.call(this, 'GET', `/sends/${encodeURIComponent(id)}`);
}

export async function cancelSend(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const id = (this.getNodeParameter('sendId', i) as string).trim();
	const reason = this.getNodeParameter('reason', i, '') as string;
	return await paprRequest.call(this, 'POST', `/sends/${encodeURIComponent(id)}/cancel`, {
		body: reason ? { reason } : {},
	});
}

export async function listSends(this: IExecuteFunctions, i: number): Promise<IDataObject[]> {
	const returnAll = this.getNodeParameter('returnAll', i) as boolean;
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i) as number);
	const filters = this.getNodeParameter('filters', i) as IDataObject;
	const qs: IDataObject = {};
	if (filters.status) qs.status = filters.status;
	if (filters.q) qs.q = filters.q;
	if (filters.needs_attention) qs.needs_attention = true;
	return await paprList.call(this, '/sends', qs, limit);
}

export async function getBalance(this: IExecuteFunctions): Promise<IDataObject> {
	return await paprRequest.call(this, 'GET', '/balance');
}
