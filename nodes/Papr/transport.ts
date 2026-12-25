import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const PAPR_API_BASE = 'https://api.withpapr.com/v1';

type PaprContext = IExecuteFunctions | IPollFunctions;

type PaprErrorBody = {
	error?: { message?: string; fields?: Record<string, string>; request_id?: string };
};

function parseBody(body: unknown): unknown {
	if (typeof body !== 'string' && !Buffer.isBuffer(body)) return body;
	try {
		return JSON.parse(body.toString());
	} catch {
		return body.toString();
	}
}

function paprApiError(this: PaprContext, statusCode: number, body: unknown): NodeApiError {
	const error = (body as PaprErrorBody | undefined)?.error ?? {};
	const details = Object.values(error.fields ?? {});
	if (error.request_id) details.push(`Request ID ${error.request_id}.`);
	return new NodeApiError(this.getNode(), { body } as JsonObject, {
		httpCode: String(statusCode),
		message: error.message ?? `Papr returned HTTP ${statusCode}`,
		description: details.join(' ') || undefined,
	});
}

export async function paprRequest(
	this: PaprContext,
	method: IHttpRequestMethods,
	path: string,
	options: Partial<IHttpRequestOptions> = {},
): Promise<IDataObject> {
	const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'paprApi', {
		method,
		url: `${PAPR_API_BASE}${path}`,
		json: true,
		...options,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	})) as IN8nHttpFullResponse;
	const body = parseBody(response.body);
	if (response.statusCode >= 400) throw paprApiError.call(this, response.statusCode, body);
	return body as IDataObject;
}

export async function paprList(
	this: PaprContext,
	path: string,
	qs: IDataObject,
	limit: number | undefined,
): Promise<IDataObject[]> {
	const results: IDataObject[] = [];
	let startingAfter: string | undefined;
	for (;;) {
		const pageSize = limit === undefined ? 100 : Math.min(100, limit - results.length);
		const page = await paprRequest.call(this, 'GET', path, {
			qs: { ...qs, limit: pageSize, ...(startingAfter ? { starting_after: startingAfter } : {}) },
		});
		const data = (page.data as IDataObject[]) ?? [];
		results.push(...data);
		const reachedLimit = limit !== undefined && results.length >= limit;
		if (!page.has_more || data.length === 0 || reachedLimit) break;
		startingAfter = data[data.length - 1].id as string;
	}
	return limit === undefined ? results : results.slice(0, limit);
}
