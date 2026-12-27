import type {
	ApiPlugin,
	ClientConfig,
	RateLimitPluginOptions,
	RequestOptions,
	RetryConfig,
} from "@api-wrappers/api-core";
import type { IGDBTokenStore } from "../auth/AuthManager";

export interface IGDBClientConfig
	extends Pick<
		ClientConfig,
		"deadlineMs" | "fetch" | "logger" | "timeoutMs" | "transport"
	> {
	/** Twitch application client id. */
	clientId: string;
	/** Twitch application client secret. Keep it out of browser bundles. */
	clientSecret: string;
	/** Merged over the default of 3 attempts, 300 ms apart and doubling. */
	retry?: Partial<RetryConfig>;
	/**
	 * Defaults to IGDB's limits of 4 requests a second and 8 open requests,
	 * shared by every client with the same `clientId`. Options given here are
	 * merged over those defaults and apply to this client only. `false` turns the
	 * limiter off.
	 */
	rateLimit?: RateLimitPluginOptions | false;
	/** Keeps the access token somewhere that outlives this process. */
	tokenStore?: IGDBTokenStore;
	plugins?: Array<ApiPlugin>;
}

/** Settings accepted by every method that sends a request. */
export type IGDBRequestOptions = Pick<
	RequestOptions,
	"cache" | "deadlineMs" | "signal" | "tags" | "timeoutMs"
>;
