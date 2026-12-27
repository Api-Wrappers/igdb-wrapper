import {
	createMockTransport,
	jsonResponse,
	type MockHandler,
} from "@api-wrappers/api-core/testing";
import type { IGDBClientConfig } from "../client/config";
import { IGDBClient } from "../client/IGDBClient";

type Reply = Response | MockHandler | Array<object>;

/** A client whose IGDB requests get `replies` in order, the last one repeating. */
export function setup(
	replies: Array<Reply> = [[]],
	config: Partial<IGDBClientConfig> = {},
) {
	let tokens = 0;
	let answered = 0;
	const transport = createMockTransport((request) => {
		if (request.url.startsWith("https://id.twitch.tv/")) {
			tokens++;
			return jsonResponse({
				access_token: `token-${tokens}`,
				expires_in: 3600,
			});
		}
		const reply = replies[Math.min(answered++, replies.length - 1)];
		if (reply instanceof Response) return reply.clone();
		if (typeof reply === "function") return (reply as MockHandler)(request);
		return jsonResponse(reply);
	});
	const client = new IGDBClient({
		clientId: "client-id",
		clientSecret: "client-secret",
		rateLimit: false,
		retry: { maxAttempts: 2, delayMs: 1 },
		transport,
		...config,
	});
	const sentTo = (host: string) =>
		transport.requests.filter((request) => new URL(request.url).host === host);
	return {
		client,
		get igdb() {
			return sentTo("api.igdb.com");
		},
		get twitch() {
			return sentTo("id.twitch.tv");
		},
		get queries() {
			return sentTo("api.igdb.com").map((request) => String(request.body));
		},
	};
}
