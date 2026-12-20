import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	IPollFunctions,
} from 'n8n-workflow';

export const PAPR_API_BASE = 'https://api.withpapr.com/v1';

type PaprContext = IExecuteFunctions | IPollFunctions;

export async function paprRequest(
	this: PaprContext,
	method: IHttpRequestMethods,
	path: string,
	options: Partial<IHttpRequestOptions> = {},
): Promise<IDataObject> {
	return (await this.helpers.httpRequestWithAuthentication.call(this, 'paprApi', {
		method,
		url: `${PAPR_API_BASE}${path}`,
		json: true,
		...options,
	})) as IDataObject;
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
