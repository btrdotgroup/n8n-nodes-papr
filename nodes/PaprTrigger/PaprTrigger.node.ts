import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { withRupeeFields } from '../Papr/money';
import { paprRequest } from '../Papr/transport';

type PollState = { lastCreatedAt?: string; seenIds?: string[] };

const STATUS_EVENTS = ['send.printing', 'send.delivered', 'send.failed', 'send.cancelled'];

function toItem(event: IDataObject): IDataObject {
	const send = ((event.data as IDataObject | undefined)?.object as IDataObject | undefined) ?? {};
	return withRupeeFields({
		...send,
		send_id: send.id,
		event_id: event.id,
		event_type: event.type,
		event_created_at: event.created_at,
	});
}

function selectNew(events: IDataObject[], state: PollState): IDataObject[] {
	if (!state.lastCreatedAt) return [];
	const seen = new Set(state.seenIds ?? []);
	return events.filter((e) => {
		const createdAt = e.created_at as string;
		if (createdAt > state.lastCreatedAt!) return true;
		return createdAt === state.lastCreatedAt && !seen.has(e.id as string);
	});
}

function nextState(events: IDataObject[], state: PollState): PollState {
	if (events.length === 0) return state;
	const newest = events.reduce(
		(max, e) => ((e.created_at as string) > max ? (e.created_at as string) : max),
		'',
	);
	if (state.lastCreatedAt && newest < state.lastCreatedAt) return state;
	const atNewest = events.filter((e) => e.created_at === newest).map((e) => e.id as string);
	const carried = newest === state.lastCreatedAt ? (state.seenIds ?? []) : [];
	return { lastCreatedAt: newest, seenIds: [...new Set([...carried, ...atNewest])] };
}

export class PaprTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Papr Trigger',
		name: 'paprTrigger',
		icon: { light: 'file:papr.light.svg', dark: 'file:papr.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when a Papr send is delivered or changes status',
		defaults: { name: 'Papr Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'paprApi', required: true }],
		properties: [
			{
				displayName: 'Trigger On',
				name: 'event',
				type: 'options',
				options: [
					{
						name: 'Send Delivered',
						value: 'send.delivered',
						description: 'A send was delivered, with who received it and when',
					},
					{
						name: 'Send Failed',
						value: 'send.failed',
						description: 'A send could not be delivered and was refunded',
					},
					{
						name: 'Send Status Changed',
						value: 'status_changed',
						description: 'A send was printed, delivered, failed or cancelled',
					},
				],
				default: 'send.delivered',
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const event = this.getNodeParameter('event') as string;
		const type = event === 'status_changed' ? 'send.*' : event;
		const page = await paprRequest.call(this, 'GET', '/events', { qs: { type, limit: 100 } });
		const events = ((page.data as IDataObject[]) ?? []).filter(
			(e) => event !== 'status_changed' || STATUS_EVENTS.includes(e.type as string),
		);

		if (this.getMode() === 'manual') {
			return events.length ? [this.helpers.returnJsonArray([toItem(events[0])])] : null;
		}

		const state = this.getWorkflowStaticData('node') as PollState;
		const fresh = selectNew(events, state);
		Object.assign(state, nextState(events, state));
		if (fresh.length === 0) return null;
		return [this.helpers.returnJsonArray(fresh.reverse().map(toItem))];
	}
}
