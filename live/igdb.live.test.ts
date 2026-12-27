/**
 * Checks the assumptions this package makes against the real IGDB API.
 * Needs TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { IGDBClient, isApiError } from "../src";

const clientId = process.env.TWITCH_CLIENT_ID;
const clientSecret = process.env.TWITCH_CLIENT_SECRET;

describe.skipIf(!clientId || !clientSecret)("IGDB", () => {
	const client = new IGDBClient({
		clientId: clientId ?? "",
		clientSecret: clientSecret ?? "",
	});
	afterAll(() => client.dispose());

	test("returns selected shapes", async () => {
		const [game] = await client.games
			.query()
			.select((game) => ({
				title: game.name,
				art: game.cover.image_id,
				genreIds: game.genres,
				platforms: game.platforms.select((platform) => ({
					label: platform.name,
				})),
			}))
			.where((game) => game.id.eq(1942))
			.execute();
		expect(game).toMatchObject({
			title: "The Witcher 3: Wild Hunt",
			art: expect.any(String),
			genreIds: expect.arrayContaining([expect.any(Number)]),
			platforms: expect.arrayContaining([{ label: expect.any(String) }]),
		});
	});

	test("returns relations as ids until they are expanded", async () => {
		const game = await client.games.findById(1942);
		expect(game.cover).toBeNumber();
		expect(game.genres?.[0]).toBeNumber();
	});

	test("finds nothing for the condition an empty in() compiles to", async () => {
		await expect(
			client.games.request("fields id; where id = 0;"),
		).resolves.toEqual([]);
	});

	test("accepts bracketed raw conditions", async () => {
		await expect(
			client.games
				.query()
				.whereRaw("id = 1942 | id = 1020")
				.where((game) => game.id.eq(1942))
				.count(),
		).resolves.toBe(1);
	});

	test("explains a rejected query", async () => {
		const error = await client.games.request("fields nope;").catch((e) => e);
		expect(isApiError(error)).toBe(true);
		expect(error.message).toMatch(/status 400: ./);
	});

	test("combines queries", async () => {
		const results = await client.multiQuery(
			client
				.multiQueryBuilder()
				.query("games", "one", (games) => games.fields("name").limit(1))
				.query("games", "none", (games) =>
					games.where((game) => game.id.in([])),
				)
				.count("platforms", "platforms"),
		);
		expect(results.one).toHaveLength(1);
		expect(results.none).toEqual([]);
		expect(results.platforms).toBeGreaterThan(100);
	});
});
