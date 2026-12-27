import type { RequestOptions, RetryConfig } from "@api-wrappers/api-core";
import { AuthManager } from "../auth/AuthManager";
import { IGDBEndpoint } from "../endpoints/Endpoint";
import type {
	IGDBAnyEntity,
	IGDBEndpointModelMap,
	IGDBPathModel,
	MetaField,
} from "../endpoints/modelMap";
import type { IGDBEndpointPath } from "../endpoints/registry";
import { IGDB_ENDPOINT_METADATA } from "../endpoints/registry";
import { HttpClient } from "../http/HttpClient";
import {
	MultiQueryBuilder,
	type MultiQueryResult,
} from "../query/MultiQueryBuilder";
import type { IGDBEntity } from "../types/models";
import type { CreateWebhookOptions, Webhook } from "../types/webhook.types";
import type { IGDBClientConfig, IGDBRequestOptions } from "./config";

const DEFAULT_RETRY: RetryConfig = { maxAttempts: 3, delayMs: 300 };

export type IGDBClientEndpoints = {
	readonly [TKey in keyof IGDBEndpointModelMap]: IGDBEndpoint<
		IGDBEndpointModelMap[TKey]
	>;
};

export interface IGDBClient extends IGDBClientEndpoints {}

// biome-ignore lint/suspicious/noUnsafeDeclarationMerging: the constructor defines every endpoint
export class IGDBClient {
	readonly #auth: AuthManager;
	readonly #http: HttpClient;

	constructor(config: IGDBClientConfig) {
		const { clientSecret, tokenStore, ...rest } = config;
		const retry = { ...DEFAULT_RETRY, ...config.retry };
		this.#auth = new AuthManager({
			clientId: config.clientId,
			clientSecret,
			fetch: config.fetch,
			logger: config.logger,
			retry,
			timeoutMs: config.timeoutMs,
			tokenStore,
			transport: config.transport,
		});
		this.#http = new HttpClient({ ...rest, retry }, this.#auth);

		for (const { key, path } of IGDB_ENDPOINT_METADATA) {
			Object.defineProperty(this, key, {
				enumerable: true,
				value: new IGDBEndpoint(this.#http, path),
			});
		}
	}

	/** An endpoint by path, typed when IGDB documents it. */
	endpoint<const TPath extends IGDBEndpointPath>(
		path: TPath,
	): IGDBEndpoint<IGDBPathModel<TPath>>;
	endpoint<TModel extends IGDBEntity = IGDBAnyEntity>(
		path: string,
	): IGDBEndpoint<TModel>;
	endpoint(path: string): IGDBEndpoint {
		return new IGDBEndpoint(this.#http, path);
	}

	/** Sends a raw APICalypse body. */
	request<T = IGDBAnyEntity>(
		endpoint: string,
		query: string,
		options?: IGDBRequestOptions,
	): Promise<Array<T>> {
		return this.#http.query<Array<T>>(endpoint, query, options);
	}

	count(
		endpoint: string,
		query = "",
		options?: IGDBRequestOptions,
	): Promise<number> {
		return this.#http.count(endpoint, query, options);
	}

	/** The fields IGDB offers on an endpoint. */
	meta(
		endpoint: string,
		options?: IGDBRequestOptions,
	): Promise<Array<MetaField>> {
		return this.endpoint(endpoint).meta(options);
	}

	requestProtobuf(
		endpoint: string,
		query: string,
		options?: IGDBRequestOptions,
	): Promise<ArrayBuffer> {
		return this.#http.queryProtobuf(endpoint, query, options);
	}

	/**
	 * Sends up to 10 queries in one request. A builder gives an object keyed by
	 * query name; a raw body gives IGDB's own list.
	 */
	multiQuery<TResults>(
		query: MultiQueryBuilder<TResults>,
		options?: IGDBRequestOptions,
	): Promise<TResults>;
	multiQuery<T = IGDBAnyEntity>(
		query: string,
		options?: IGDBRequestOptions,
	): Promise<Array<MultiQueryResult<T>>>;
	async multiQuery(
		query: string | MultiQueryBuilder<unknown>,
		options?: IGDBRequestOptions,
	): Promise<unknown> {
		const response = await this.#http.query<Array<MultiQueryResult<unknown>>>(
			"multiquery",
			typeof query === "string" ? query : query.raw(),
			options,
		);
		return typeof query === "string" ? response : query.readResults(response);
	}

	multiQueryBuilder(): MultiQueryBuilder {
		return new MultiQueryBuilder();
	}

	createWebhook(
		endpoint: string,
		{ method, secret, url }: CreateWebhookOptions,
		options?: IGDBRequestOptions,
	): Promise<Webhook> {
		return this.#webhooks(`${endpoint}/webhooks`, {
			...options,
			method: "POST",
			body: new URLSearchParams({ method, secret, url }),
		});
	}

	listWebhooks(options?: IGDBRequestOptions): Promise<Array<Webhook>> {
		return this.#webhooks("webhooks", { ...options });
	}

	getWebhook(
		id: number | string,
		options?: IGDBRequestOptions,
	): Promise<Webhook> {
		return this.#webhooks(`webhooks/${id}`, { ...options });
	}

	deleteWebhook(
		id: number | string,
		options?: IGDBRequestOptions,
	): Promise<Webhook> {
		return this.#webhooks(`webhooks/${id}`, {
			...options,
			method: "DELETE",
		});
	}

	/** Asks IGDB to send one record to a webhook. */
	testWebhook(
		endpoint: string,
		webhookId: number | string,
		entityId: number | string,
		options?: IGDBRequestOptions,
	): Promise<unknown> {
		return this.#webhooks(`${endpoint}/webhooks/test/${webhookId}`, {
			...options,
			method: "POST",
			query: { entityId },
		});
	}

	/** Webhook state changes on every call, so a cache plugin must not see it. */
	#webhooks<T>(path: string, options: RequestOptions): Promise<T> {
		return this.#http.request<T>(path, { ...options, cache: false });
	}

	async dispose(): Promise<void> {
		await Promise.all([this.#http.dispose(), this.#auth.dispose()]);
	}
}
