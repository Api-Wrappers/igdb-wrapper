import {
	AuthError,
	type BaseHttpClient,
	type ClientConfig,
	createClient,
	isApiError,
	type MaybePromise,
} from "@api-wrappers/api-core";
import { describeErrorBody } from "../http/errorBody";

const TOKEN_BUFFER_MS = 60_000;
const TWITCH_AUTH_BASE = "https://id.twitch.tv";

export interface IGDBToken {
	accessToken: string;
	/** Unix time in milliseconds. */
	expiresAt: number;
}

/**
 * Shares the access token between processes, so serverless functions do not
 * request one on every cold start. The token is a credential: store it safely.
 */
export interface IGDBTokenStore {
	get(): MaybePromise<IGDBToken | null | undefined>;
	set(token: IGDBToken): MaybePromise<void>;
}

export interface AuthManagerOptions
	extends Pick<
		ClientConfig,
		"fetch" | "logger" | "retry" | "timeoutMs" | "transport"
	> {
	clientId: string;
	clientSecret: string;
	tokenStore?: IGDBTokenStore;
}

interface TwitchTokenResponse {
	access_token: string;
	expires_in: number;
}

export class AuthManager {
	readonly #client: BaseHttpClient;
	readonly #credentials: Record<string, string>;
	readonly #store: IGDBTokenStore | undefined;
	#token: IGDBToken | undefined;
	#rejectedToken: string | undefined;
	#pending: Promise<string> | undefined;

	constructor(options: AuthManagerOptions) {
		const { clientId, clientSecret, tokenStore, ...config } = options;
		this.#credentials = {
			client_id: clientId,
			client_secret: clientSecret,
			grant_type: "client_credentials",
		};
		this.#store = tokenStore;
		this.#client = createClient({ ...config, baseUrl: TWITCH_AUTH_BASE });
	}

	async getAccessToken(): Promise<string> {
		if (isUsable(this.#token)) return this.#token.accessToken;
		this.#pending ??= this.#load().finally(() => {
			this.#pending = undefined;
		});
		return this.#pending;
	}

	/** Drops a token IGDB no longer accepts. */
	reject(accessToken: string): void {
		this.#rejectedToken = accessToken;
		if (this.#token?.accessToken === accessToken) this.#token = undefined;
	}

	dispose(): Promise<void> {
		return this.#client.dispose();
	}

	async #load(): Promise<string> {
		const stored = await this.#store?.get();
		if (isUsable(stored) && stored.accessToken !== this.#rejectedToken) {
			this.#token = stored;
		} else {
			this.#token = await this.#request();
			await this.#store?.set(this.#token);
		}
		return this.#token.accessToken;
	}

	async #request(): Promise<IGDBToken> {
		try {
			const data = await this.#client.post<TwitchTokenResponse>(
				"/oauth2/token",
				new URLSearchParams(this.#credentials),
				{ idempotent: true },
			);
			return {
				accessToken: data.access_token,
				expiresAt: Date.now() + data.expires_in * 1000,
			};
		} catch (error) {
			// Twitch answers 400 for an unknown client id and 403 for a wrong secret.
			if (isApiError(error) && [400, 401, 403].includes(error.status)) {
				const reason = describeErrorBody(error.responseBody);
				throw new AuthError(
					`Twitch rejected the IGDB credentials${reason ? `: ${reason}` : ""}`,
					error.status,
					error.responseBody,
					error,
					error,
				);
			}
			throw error;
		}
	}
}

function isUsable(token: IGDBToken | null | undefined): token is IGDBToken {
	return (
		token !== null &&
		token !== undefined &&
		Date.now() < token.expiresAt - TOKEN_BUFFER_MS
	);
}
