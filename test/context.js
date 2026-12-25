'use strict';

const { NodeOperationError } = require('n8n-workflow');

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

class HttpStatus {
	constructor(statusCode, body) {
		this.statusCode = statusCode;
		this.body = body;
	}
}

const httpStatus = (statusCode, body) => new HttpStatus(statusCode, body);

function fakeApi(routes) {
	const calls = [];
	const handler = async (credential, options) => {
		calls.push({ credential, ...options });
		const key = `${options.method} ${options.url}`;
		const route = routes[key];
		if (!route) throw new Error(`No fake route for ${key}`);
		const result = typeof route === 'function' ? route(options, calls.length) : route;
		const response = result instanceof HttpStatus ? result : httpStatus(200, result);
		return options.returnFullResponse ? response : response.body;
	};
	return { calls, handler };
}

function executeContext({ params, items = [{ json: {} }], api, binary, download, continueOnFail = false, executionId = '501' }) {
	const paramsFor = (i) => (Array.isArray(params) ? params[i] : params);
	return {
		getInputData: () => items,
		getExecutionId: () => executionId,
		getNode: () => ({ id: 'node-1', name: 'Papr', type: 'n8n-nodes-papr.papr', typeVersion: 1, parameters: {} }),
		getNodeParameter: (name, i, fallback) => {
			const value = paramsFor(i)[name];
			if (value === undefined && fallback === undefined) throw new Error(`Missing parameter ${name}`);
			return value === undefined ? fallback : value;
		},
		continueOnFail: () => continueOnFail,
		helpers: {
			httpRequestWithAuthentication: api.handler,
			httpRequest: async (options) => {
				if (!download) throw new Error('No download expected');
				download.calls.push(options);
				return download.body;
			},
			assertBinaryData: (i, field) => {
				if (!binary || !binary[field]) throw new NodeOperationError({ name: 'Papr' }, `No binary field ${field}`);
				return binary[field].meta;
			},
			getBinaryDataBuffer: async (i, field) => binary[field].bytes,
		},
	};
}

function pollContext({ event, api, mode = 'trigger', staticData = {} }) {
	return {
		getNodeParameter: (name) => ({ event })[name],
		getMode: () => mode,
		getWorkflowStaticData: () => staticData,
		getNode: () => ({ name: 'Papr Trigger' }),
		helpers: {
			httpRequestWithAuthentication: api.handler,
			returnJsonArray: (rows) => rows.map((json) => ({ json })),
		},
	};
}

const event = (id, type, createdAt, send = {}) => ({
	id,
	object: 'event',
	type,
	created_at: createdAt,
	data: { object: { id: 'PP-7KQ2MX', object: 'send', status: 'delivered', ...send } },
});

module.exports = { PDF, fakeApi, httpStatus, executeContext, pollContext, event };
