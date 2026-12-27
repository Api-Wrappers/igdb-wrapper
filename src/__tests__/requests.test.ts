import { describe, expect, test } from "bun:test";
import {
	createCachePlugin,
	type IGDBToken,
	isApiError,
	isAuthError,
	isTimeoutError,
} from "../index";
import { setup } from "./support";

const unauthorized = Response.json({ message: "bad token" }, { status: 401 });

describe("auth", () => {
	test("sends the secret in the body, never in the URL", async () => {
		const context = setup();
		await context.client.games.query().execute();
		expect(context.twitch[0]?.url).toBe("https://id.twitch.tv/oauth2/token");
		expect(String(context.twitch[0]?.body)).toContain(
			"client_secret=client-secret",
		);
	});

	test("replaces a revoked token and repeats the request", async () => {
		const context = setup([unauthorized, [{ id: 1 }]]);
		await expect(
			context.client.games.query().fields("id").execute(),
		).resolves.toEqual([{ id: 1 }]);
		expect(context.igdb.map(({ headers }) => headers.authorization)).toEqual([
			"Bearer token-1",
			"Bearer token-2",
		]);
	});

	test("gives up when a new token is refused too", async () => {
		const context = setup([unauthorized]);
		const error = await context.client.games
			.query()
			.execute()
			.catch((e) => e);
		expect(isAuthError(error)).toBe(true);
		expect(error.message).toContain("bad token");
		expect(context.igdb).toHaveLength(2);
	});

	test("explains rejected credentials", async () => {
		const { client } = setup([[]], {
			transport: {
				execute: async () =>
					Response.json(
						{ status: 403, message: "invalid client secret" },
						{ status: 403 },
					),
			},
		});
		const error = await client.games
			.query()
			.execute()
			.catch((e) => e);
		expect(isAuthError(error)).toBe(true);
		expect(error.status).toBe(403);
		expect(error.message).toBe(
			"Twitch rejected the IGDB credentials: invalid client secret",
		);
		expect(JSON.stringify(error)).not.toContain("client-secret");
	});

	test("retries the token request, then reports the original failure", async () => {
		let attempts = 0;
		const { client } = setup([[]], {
			transport: {
				async execute() {
					attempts++;
					throw new TypeError("network down");
				},
			},
		});
		const error = await client.games
			.query()
			.execute()
			.catch((e) => e);
		expect(error).toBeInstanceOf(TypeError);
		expect(error.message).toBe("network down");
		expect(attempts).toBeGreaterThanOrEqual(2);
	});

	test("shares a token through a token store", async () => {
		let stored: IGDBToken | undefined;
		const tokenStore = {
			get: () => stored,
			set: (token: IGDBToken) => {
				stored = token;
			},
		};
		const first = setup([[]], { tokenStore });
		await first.client.games.query().execute();
		expect(stored?.accessToken).toBe("token-1");

		const second = setup([[]], { tokenStore });
		await second.client.games.query().execute();
		expect(second.twitch).toHaveLength(0);

		const revoked = setup([unauthorized, []], { tokenStore });
		stored = { accessToken: "revoked", expiresAt: Date.now() + 3_600_000 };
		await revoked.client.games.query().execute();
		expect(revoked.twitch).toHaveLength(1);
		expect(stored.accessToken).toBe("token-1");
	});
});

describe("errors", () => {
	test("keep the status and IGDB's explanation", async () => {
		const { client } = setup([
			Response.json(
				[{ title: "Syntax Error", status: 400, cause: "Expecting a STRING" }],
				{ status: 400 },
			),
		]);
		const error = await client.games.request("nope").catch((e) => e);
		expect(isApiError(error)).toBe(true);
		expect(error.status).toBe(400);
		expect(error.message).toBe(
			"POST /v4/games failed with status 400: Syntax Error - Expecting a STRING",
		);
	});

	test("tell a timeout from a server error", async () => {
		const slow = setup([
			({ signal }) =>
				new Promise((_, reject) => {
					signal?.addEventListener("abort", () => reject(signal.reason));
				}),
		]);
		const timeout = await slow.client.games
			.query()
			.execute({ timeoutMs: 5 })
			.catch((e) => e);
		expect(isTimeoutError(timeout)).toBe(true);

		const down = setup([new Response("oops", { status: 500 })]);
		const failure = await down.client.games
			.query()
			.execute()
			.catch((e) => e);
		expect(failure.status).toBe(500);
		expect(down.igdb).toHaveLength(2);
	});
});

describe("requests", () => {
	test("reads are retried, webhook registrations are not", async () => {
		const reads = setup([new Response(null, { status: 503 }), [{ id: 1 }]]);
		await expect(reads.client.games.query().execute()).resolves.toHaveLength(1);

		const writes = setup([new Response(null, { status: 503 })]);
		await expect(
			writes.client.createWebhook("games", {
				method: "create",
				secret: "s",
				url: "https://example.com",
			}),
		).rejects.toThrow("503");
		expect(writes.igdb).toHaveLength(1);
	});

	test("every kind of call can be cancelled", async () => {
		const context = setup();
		const { client } = context;
		const signal = AbortSignal.abort(new Error("stop"));
		const games = client.games;
		const query = games.query();
		for (const call of [
			() => query.execute({ signal }),
			() => query.first({ signal }),
			() => query.firstOrThrow({ signal }),
			() => query.exists({ signal }),
			() => query.count({ signal }),
			() => query.paginate({ signal }).all(),
			() => games.findById(1, { signal }),
			() => games.findByIds([1], { signal }),
			() => games.findBySlug("a", { signal }),
			() => games.request("fields id;", { signal }),
			() => games.count("", { signal }),
			() => games.meta({ signal }),
			() => games.requestProtobuf("fields id;", { signal }),
			() => client.request("games", "fields id;", { signal }),
			() => client.count("games", "", { signal }),
			() => client.meta("games", { signal }),
			() => client.requestProtobuf("games", "fields id;", { signal }),
			() => client.multiQuery("", { signal }),
			() => client.listWebhooks({ signal }),
			() => client.getWebhook(1, { signal }),
			() => client.deleteWebhook(1, { signal }),
			() => client.testWebhook("games", 1, 1, { signal }),
		]) {
			await expect(call()).rejects.toThrow("stop");
		}
		expect(context.igdb).toHaveLength(0);
	});

	test("cancelling during the token request does not fail other calls", async () => {
		const context = setup([[{ id: 1 }]]);
		const controller = new AbortController();
		const cancelled = context.client.games
			.query()
			.execute({ signal: controller.signal });
		const other = context.client.platforms.query().execute();
		controller.abort(new Error("stop"));
		await expect(cancelled).rejects.toThrow("stop");
		await expect(other).resolves.toEqual([{ id: 1 }]);
		expect(context.twitch).toHaveLength(1);
	});

	test("queries can be cached, webhook calls never are", async () => {
		const context = setup([[{ id: 1 }]], {
			plugins: [createCachePlugin({ methods: ["GET", "POST"], ttlMs: 1000 })],
		});
		const { client } = context;
		await client.games.query().execute();
		await client.games.query().execute();
		await client.games.query().limit(1).execute();
		expect(context.igdb).toHaveLength(2);

		const webhook = { method: "create", secret: "s", url: "https://x.test" };
		await client.createWebhook("games", webhook as never);
		await client.createWebhook("games", webhook as never);
		await client.listWebhooks();
		await client.listWebhooks();
		await client.getWebhook(1);
		await client.getWebhook(1);
		expect(context.igdb).toHaveLength(8);
	});
});

describe("rate limit", () => {
	test("lets four requests go at once, shared between clients", async () => {
		const options = { clientId: "shared", rateLimit: undefined };
		const contexts = [setup([[]], options), setup([[]], options)];
		const start = performance.now();
		const startedAt: Array<number> = [];
		await Promise.all(
			Array.from({ length: 5 }, async (_, index) => {
				await contexts[index % 2]?.client.games.query().execute();
				startedAt.push(performance.now() - start);
			}),
		);
		expect(startedAt[3]).toBeLessThan(500);
		expect(startedAt[4]).toBeGreaterThan(950);
	});
});
