'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PaprApi } = require('../dist/credentials/PaprApi.credentials.js');

test('credential sends the key as a bearer token with the pinned API version', () => {
	const credential = new PaprApi();
	assert.equal(credential.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}');
	assert.equal(credential.authenticate.properties.headers['Papr-Version'], '2026-12-01');
});

test('credential is tested by reading the balance', () => {
	const credential = new PaprApi();
	assert.equal(credential.test.request.baseURL, 'https://api.withpapr.com/v1');
	assert.equal(credential.test.request.url, '/balance');
});
