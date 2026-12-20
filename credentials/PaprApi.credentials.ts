import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class PaprApi implements ICredentialType {
	name = 'paprApi';

	displayName = 'Papr API';

	icon: Icon = { light: 'file:papr.light.svg', dark: 'file:papr.dark.svg' };

	documentationUrl =
		'https://github.com/jalantechnologies/n8n-nodes-papr#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'papr_test_...',
			description:
				'Create a key in Papr at withpapr.com/app/developers. A papr_test_ key never prints or charges; a simulator delivers test sends in about a minute.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
				'Papr-Version': '2026-12-01',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.withpapr.com/v1',
			url: '/balance',
		},
	};
}
