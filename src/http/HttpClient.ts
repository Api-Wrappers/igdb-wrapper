import {
	type ApiPlugin,
	type BaseHttpClient,
	createAuthPlugin,
	createClient,
	createRateLimitPlugin,
	isApiError,
	isPluginError,
	type RateLimitPluginOptions,
	type RequestOptions,
	type RetryConfig,
	unwrapPluginError,
} from "@api-wrappers/api-core";
import type { AuthManager } from "../auth/AuthManager";
import type { IGDBClientConfig, IGDBRequestOptions } from "../client/config";
import type { QuerySource } from "../query/QueryBuilder";
import { trimSlashes } from "../utils/trimSlashes";
import { describeErrorBody } from "./errorBody";

const IGDB_BASE = "https://api.igdb.com/v4";

const DEFAULT_RATE_LIMIT: RateLimitPluginOptions = {
	maxConcurrent: 8,
	intervalMs: 1000,
	maxRequestsPerInterval: 4,
};

/** IGDB counts requests per application, however many clients send them. */
const sharedLimiters = new Map<string, ApiPlugin>();

export class HttpClient {
	readonly #client: BaseHttpClient;

	constructor(
		config: Omit<IGDBClientConfig, "clientSecret" | "retry" | "tokenStore"> & {
			retry: RetryConfig;
		},
		auth: AuthManager,
	) {
		const { clientId, rateLimit, plugins = [], ...rest } = config;
		this.#client = createClient({
			...rest,
			baseUrl: IGDB_BASE,
			defaultHeaders: { accept: "application/json", "client-id": clientId },
			plugins: [
				...createLimiter(clientId, rateLimit),
				createAuthPlugin({
					getToken: () => auth.getAccessToken(),
					onUnauthorized: (token) => auth.reject(token),
				}),
				...plugins,
			],
		});
	}

	/** Binds an endpoint path for query builders. */
	source(endpoint: string): QuerySource {
		const path = trimSlashes(endpoint);
		return {
			path,
			execute: (query, options) =>
				this.query<Array<unknown>>(path, query, options),
			count: (query, options) => this.count(path, query, options),
		};
	}

	/** Sends an APICalypse body. Queries only read, so they may be retried. */
	query<T>(
		endpoint: string,
		body: string,
		options?: RequestOptions,
	): Promise<T> {
		return this.request<T>(endpoint, {
			...options,
			method: "POST",
			body,
			headers: { "content-type": "text/plain", ...options?.headers },
			idempotent: true,
		});
	}

	async count(
		endpoint: string,
		query: string,
		options?: IGDBRequestOptions,
	): Promise<number> {
		const { count } = await this.query<{ count: number }>(
			`${trimSlashes(endpoint)}/count`,
			query,
			options,
		);
		return count;
	}

	queryProtobuf(
		endpoint: string,
		query: string,
		options?: IGDBRequestOptions,
	): Promise<ArrayBuffer> {
		const path = trimSlashes(endpoint).replace(/\.pb$/, "");
		return this.query<ArrayBuffer>(`${path}.pb`, query, {
			...options,
			headers: { accept: "application/octet-stream" },
			responseType: "arrayBuffer",
		});
	}

	async request<T>(endpoint: string, options: RequestOptions): Promise<T> {
		try {
			return await this.#client.request<T>(`/${trimSlashes(endpoint)}`, {
				...options,
				detectError({ error }) {
					if (!isApiError(error)) return undefined;
					const reason = describeErrorBody(error.responseBody);
					if (reason) error.message += `: ${reason}`;
					return error;
				},
			});
		} catch (error) {
			// A failed token request is about Twitch, not about the auth plugin.
			throw isPluginError(error) && error.plugin === "auth"
				? unwrapPluginError(error)
				: error;
		}
	}

	dispose(): Promise<void> {
		return this.#client.dispose();
	}
}

function createLimiter(
	clientId: string,
	options: IGDBClientConfig["rateLimit"],
): Array<ApiPlugin> {
	if (options === false) return [];
	if (options) {
		return [createRateLimitPlugin({ ...DEFAULT_RATE_LIMIT, ...options })];
	}
	const shared =
		sharedLimiters.get(clientId) ?? createRateLimitPlugin(DEFAULT_RATE_LIMIT);
	sharedLimiters.set(clientId, shared);
	return [shared];
}
