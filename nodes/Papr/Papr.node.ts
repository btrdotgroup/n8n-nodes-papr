import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { balanceOperations, resourceProperty, sendFields, sendOperations } from './description';
import { withRupeeFields } from './money';
import { cancelSend, createSend, getBalance, getSend, listSends } from './send';

async function runOperation(
	this: IExecuteFunctions,
	resource: string,
	operation: string,
	i: number,
): Promise<IDataObject | IDataObject[]> {
	if (resource === 'balance' && operation === 'get') return await getBalance.call(this);
	if (resource === 'send' && operation === 'create') return await createSend.call(this, i);
	if (resource === 'send' && operation === 'get') return await getSend.call(this, i);
	if (resource === 'send' && operation === 'getAll') return await listSends.call(this, i);
	if (resource === 'send' && operation === 'cancel') return await cancelSend.call(this, i);
	throw new NodeOperationError(this.getNode(), `Unsupported operation ${resource}.${operation}`, {
		itemIndex: i,
	});
}

export class Papr implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Papr',
		name: 'papr',
		icon: { light: 'file:papr.light.svg', dark: 'file:papr.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send a document on paper from any n8n workflow',
		defaults: { name: 'Papr' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'paprApi', required: true }],
		properties: [resourceProperty, sendOperations, balanceOperations, ...sendFields],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			const resource = this.getNodeParameter('resource', i) as string;
			const operation = this.getNodeParameter('operation', i) as string;
			try {
				const result = await runOperation.call(this, resource, operation, i);
				const rows = Array.isArray(result) ? result : [result];
				for (const row of rows) returnData.push({ json: withRupeeFields(row), pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					const { message, description } = error as NodeOperationError;
					const json: IDataObject = description ? { error: message, details: description } : { error: message };
					returnData.push({ json, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}
		return [returnData];
	}
}
