'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Papr } = require('../dist/nodes/Papr/Papr.node.js');
const { PDF, fakeApi, httpStatus, executeContext } = require('./context');

const API = 'https://api.withpapr.com/v1';

const createParams = (overrides = {}) => ({
	resource: 'send',
	operation: 'create',
	fileSource: 'binary',
	binaryPropertyName: 'data',
	recipientName: 'Asha Rao',
	recipientPhone: '+91 98765 43210',
	houseNumber: 'Flat 402',
	building: 'Prestige Towers',
	area: 'MG Road',
	city: 'Bengaluru',
	state: 'Karnataka',
	pincode: '560001',
	colorMode: 'color',
	copies: 2,
	additionalFields: { reference: 'INV-1001', landmark: 'Near the metro', idempotencyKey: 'inv-1001' },
	...overrides,
});

const run = (ctx) => new Papr().execute.call(ctx);

test('create send posts the binary PDF as multipart with the recipient and options', async () => {
	const api = fakeApi({ [`POST ${API}/sends`]: { id: 'PP-7KQ2MX', status: 'queued' } });
	const ctx = executeContext({
		params: createParams(),
		api,
		binary: { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf', mimeType: 'application/pdf' } } },
	});

	const [out] = await run(ctx);

	assert.deepEqual(out, [{ json: { id: 'PP-7KQ2MX', status: 'queued' }, pairedItem: { item: 0 } }]);
	const call = api.calls[0];
	assert.equal(call.credential, 'paprApi');
	assert.equal(call.headers['Idempotency-Key'], 'inv-1001');
	const body = await new Response(call.body).text();
	assert.match(body, /filename="INV-1001.pdf"/);
	assert.match(body, /"landmark":"Near the metro"/);
	assert.match(body, /"pincode":"560001"/);
	assert.match(body, /"phone":"9876543210"/);
	assert.match(body, /"house_number":"Flat 402"/);
	assert.match(body, /"building":"Prestige Towers"/);
	assert.match(body, /"area":"MG Road"/);
	assert.doesNotMatch(body, /address_line/);
	assert.match(body, /name="color_mode"\r\n\r\ncolor/);
	assert.match(body, /name="copies"\r\n\r\n2/);
	assert.match(body, /name="reference"\r\n\r\nINV-1001/);
	assert.doesNotMatch(body, /save_to_address_book/);
});

test('create send downloads a PDF from a URL without Papr credentials', async () => {
	const api = fakeApi({ [`POST ${API}/sends`]: { id: 'PP-7KQ2MX' } });
	const download = { calls: [], body: PDF.buffer.slice(PDF.byteOffset, PDF.byteOffset + PDF.length) };
	const ctx = executeContext({
		params: createParams({ fileSource: 'url', fileUrl: 'https://files.example.com/a/offer%20letter.pdf', additionalFields: {} }),
		api,
		download,
	});

	await run(ctx);

	assert.equal(download.calls[0].url, 'https://files.example.com/a/offer%20letter.pdf');
	assert.equal(download.calls[0].headers, undefined);
	const body = await new Response(api.calls[0].body).text();
	assert.match(body, /filename="offer letter.pdf"/);
});

test('create send without an idempotency key sends one built from the execution, node and item', async () => {
	const api = fakeApi({ [`POST ${API}/sends`]: { id: 'PP-7KQ2MX' } });
	const binary = { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf' } } };
	const params = createParams({ additionalFields: {} });
	const items = [{ json: {} }, { json: {} }];

	await run(executeContext({ params, items, api, binary, executionId: '77' }));
	await run(executeContext({ params, items, api, binary, executionId: '77' }));

	const keys = api.calls.map((call) => call.headers['Idempotency-Key']);
	assert.deepEqual(keys, ['n8n-77-node-1-0', 'n8n-77-node-1-1', 'n8n-77-node-1-0', 'n8n-77-node-1-1']);
});

test('create send refuses a file that is not a PDF before calling Papr', async () => {
	const api = fakeApi({});
	const ctx = executeContext({
		params: createParams(),
		api,
		binary: { data: { bytes: Buffer.from('hello'), meta: { fileName: 'a.txt' } } },
	});

	await assert.rejects(run(ctx), /The file is not a PDF/);
	assert.equal(api.calls.length, 0);
});

for (const [label, phone] of [
	['missing', ''],
	['a landline', '022 2345 6789'],
	['a toll free number', '1800 123 4567'],
]) {
	test(`create send refuses a recipient phone that is ${label} before calling Papr`, async () => {
		const api = fakeApi({});
		const ctx = executeContext({
			params: createParams({ recipientPhone: phone }),
			api,
			binary: { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf' } } },
		});

		await assert.rejects(run(ctx), /Add the recipient's 10 digit mobile number. Landlines are not accepted./);
		assert.equal(api.calls.length, 0);
	});
}

for (const [parameter, message] of [
	['houseNumber', /house, flat or office number/],
	['building', /building or society name/],
	['area', /street or area/],
]) {
	test(`create send refuses a recipient without ${parameter} before calling Papr`, async () => {
		const api = fakeApi({});
		const ctx = executeContext({
			params: createParams({ [parameter]: ' ' }),
			api,
			binary: { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf' } } },
		});

		await assert.rejects(run(ctx), message);
		assert.equal(api.calls.length, 0);
	});
}

test('create send passes the floor and normalises a mobile with a leading 0', async () => {
	const api = fakeApi({ [`POST ${API}/sends`]: { id: 'PP-7KQ2MX' } });
	const ctx = executeContext({
		params: createParams({ recipientPhone: '09876543210', additionalFields: { floor: '4th floor' } }),
		api,
		binary: { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf' } } },
	});

	await run(ctx);

	const body = await new Response(api.calls[0].body).text();
	assert.match(body, /"phone":"9876543210"/);
	assert.match(body, /"floor":"4th floor"/);
});

test('get many follows cursors until the limit', async () => {
	const api = fakeApi({
		[`GET ${API}/sends`]: (options, n) =>
			n === 1
				? { data: [{ id: 'PP-1' }, { id: 'PP-2' }], has_more: true }
				: { data: [{ id: 'PP-3' }, { id: 'PP-4' }], has_more: true },
	});
	const ctx = executeContext({
		params: { resource: 'send', operation: 'getAll', returnAll: false, limit: 3, filters: { status: 'delivered' } },
		api,
	});

	const [out] = await run(ctx);

	assert.deepEqual(out.map((o) => o.json.id), ['PP-1', 'PP-2', 'PP-3']);
	assert.deepEqual(api.calls[0].qs, { status: 'delivered', limit: 3 });
	assert.deepEqual(api.calls[1].qs, { status: 'delivered', limit: 1, starting_after: 'PP-2' });
});

test('get and cancel address the send by code', async () => {
	const api = fakeApi({
		[`GET ${API}/sends/PP-7KQ2MX`]: { id: 'PP-7KQ2MX', status: 'delivered' },
		[`POST ${API}/sends/PP-7KQ2MX/cancel`]: { id: 'PP-7KQ2MX', status: 'cancelled' },
	});
	const ctx = executeContext({
		items: [{ json: {} }, { json: {} }],
		params: [
			{ resource: 'send', operation: 'get', sendId: ' PP-7KQ2MX ' },
			{ resource: 'send', operation: 'cancel', sendId: 'PP-7KQ2MX', reason: 'Wrong address' },
		],
		api,
	});

	const [out] = await run(ctx);

	assert.deepEqual(out.map((o) => o.json.status), ['delivered', 'cancelled']);
	assert.deepEqual(api.calls[1].body, { reason: 'Wrong address' });
});

test('balance returns the wallet', async () => {
	const api = fakeApi({ [`GET ${API}/balance`]: { object: 'balance', available_paise: 100000 } });
	const [out] = await run(executeContext({ params: { resource: 'balance', operation: 'get' }, api }));
	assert.equal(out[0].json.available_paise, 100000);
});

test('continue on fail returns the error for the failing item', async () => {
	const api = fakeApi({});
	const ctx = executeContext({
		params: { resource: 'send', operation: 'get', sendId: 'PP-NOPE00' },
		api,
		continueOnFail: true,
	});

	const [out] = await run(ctx);

	assert.match(out[0].json.error, /No fake route/);
});

test('a Papr validation error shows the message and each field problem', async () => {
	const api = fakeApi({
		[`POST ${API}/sends`]: httpStatus(400, {
			error: {
				type: 'invalid_request',
				code: 'parameter_invalid',
				message: 'Some fields are invalid.',
				fields: { 'recipient.state': 'Pick a state.', 'recipient.area': 'Add the street, area or locality.' },
				request_id: 'req_123',
			},
		}),
	});
	const ctx = executeContext({
		params: createParams(),
		api,
		binary: { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf' } } },
	});

	await assert.rejects(run(ctx), (error) => {
		assert.equal(error.message, 'Some fields are invalid.');
		assert.equal(error.description, 'Pick a state. Add the street, area or locality. Request ID req_123.');
		assert.equal(error.httpCode, '400');
		return true;
	});
});

test('an invalid key shows the message Papr returns', async () => {
	const api = fakeApi({
		[`GET ${API}/balance`]: httpStatus(401, {
			error: { type: 'authentication_error', code: 'api_key_invalid', message: 'This API key is invalid, revoked or expired.' },
		}),
	});

	await assert.rejects(
		run(executeContext({ params: { resource: 'balance', operation: 'get' }, api })),
		/This API key is invalid, revoked or expired./,
	);
});

test('a JSON response given as text is parsed', async () => {
	const api = fakeApi({ [`POST ${API}/sends`]: '{"id":"PP-7KQ2MX","status":"queued"}' });
	const ctx = executeContext({
		params: createParams(),
		api,
		binary: { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf' } } },
	});

	const [out] = await run(ctx);

	assert.equal(out[0].json.id, 'PP-7KQ2MX');
});

test('continue on fail keeps the field problems in description', async () => {
	const api = fakeApi({
		[`POST ${API}/sends`]: httpStatus(400, { error: { message: 'Some fields are invalid.', fields: { 'recipient.state': 'Pick a state.' } } }),
	});
	const ctx = executeContext({
		params: createParams(),
		api,
		binary: { data: { bytes: PDF, meta: { fileName: 'INV-1001.pdf' } } },
		continueOnFail: true,
	});

	const [out] = await run(ctx);

	assert.deepEqual(out[0].json, { error: 'Some fields are invalid.', description: 'Pick a state.' });
});
