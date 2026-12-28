'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PaprTrigger } = require('../dist/nodes/PaprTrigger/PaprTrigger.node.js');
const { fakeApi, pollContext, event } = require('./context');

const URL = 'https://api.withpapr.com/v1/events';
const poll = (ctx) => new PaprTrigger().poll.call(ctx);

test('first poll records where it is and emits nothing', async () => {
	const api = fakeApi({ [`GET ${URL}`]: { data: [event('evt_1', 'send.delivered', '2026-12-20T10:00:00Z')] } });
	const staticData = {};

	const out = await poll(pollContext({ event: 'send.delivered', api, staticData }));

	assert.equal(out, null);
	assert.deepEqual(api.calls[0].qs, { type: 'send.delivered', limit: 100 });
	assert.deepEqual(staticData, { lastCreatedAt: '2026-12-20T10:00:00Z', seenIds: ['evt_1'] });
});

test('later polls emit only new events, oldest first, once each', async () => {
	const staticData = { lastCreatedAt: '2026-12-20T10:00:00Z', seenIds: ['evt_1'] };
	const page = {
		data: [
			event('evt_3', 'send.delivered', '2026-12-20T10:05:00Z', { id: 'PP-B', total_paise: 4400 }),
			event('evt_2', 'send.delivered', '2026-12-20T10:00:00Z', { id: 'PP-A' }),
			event('evt_1', 'send.delivered', '2026-12-20T10:00:00Z'),
		],
	};
	const api = fakeApi({ [`GET ${URL}`]: page });

	const first = await poll(pollContext({ event: 'send.delivered', api, staticData }));
	const second = await poll(pollContext({ event: 'send.delivered', api, staticData }));

	assert.deepEqual(first[0].map((i) => i.json.event_id), ['evt_2', 'evt_3']);
	assert.equal(first[0][1].json.send_id, 'PP-B');
	assert.equal(first[0][1].json.total_formatted, '₹44.00');
	assert.equal(second, null);
});

test('status changed polls all send events and skips creation and updates', async () => {
	const staticData = { lastCreatedAt: '2026-12-20T09:00:00Z', seenIds: [] };
	const api = fakeApi({
		[`GET ${URL}`]: {
			data: [
				event('evt_3', 'send.updated', '2026-12-20T10:03:00Z'),
				event('evt_2', 'send.printing', '2026-12-20T10:02:00Z'),
				event('evt_1', 'send.created', '2026-12-20T10:01:00Z'),
			],
		},
	});

	const out = await poll(pollContext({ event: 'status_changed', api, staticData }));

	assert.equal(api.calls[0].qs.type, 'send.*');
	assert.deepEqual(out[0].map((i) => i.json.event_type), ['send.printing']);
});

test('manual run returns the latest event as a sample', async () => {
	const api = fakeApi({
		[`GET ${URL}`]: { data: [event('evt_9', 'send.delivered', '2026-12-20T10:00:00Z'), event('evt_8', 'send.delivered', '2026-12-20T09:00:00Z')] },
	});

	const out = await poll(pollContext({ event: 'send.delivered', api, mode: 'manual' }));

	assert.deepEqual(out[0].map((i) => i.json.event_id), ['evt_9']);
});
