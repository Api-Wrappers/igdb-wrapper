import { describe, expect, test } from "bun:test";
import { MultiQueryBuilder, ValidationError } from "../index";
import { setup } from "./support";

describe("select()", () => {
	test("returns the shape it was given", async () => {
		const { client } = setup([
			[
				{
					id: 1,
					name: "Halo",
					cover: { id: 9, image_id: "co1" },
					videos: [
						{ id: 1, name: "Trailer", video_id: "abc" },
						{ id: 2, video_id: "def" },
					],
					involved_companies: [
						{ id: 5, company: { id: 7, name: "Bungie" } },
						{ id: 6, company: { id: 8, name: "343" } },
					],
				},
				{ id: 2, name: "Unknown" },
			],
		]);

		const rows = await client.games
			.query()
			.select((game) => ({
				title: game.name,
				coverId: game.cover,
				art: { url: game.cover.image_id },
				labels: game.videos.name,
				companies: game.involved_companies.company.name,
				videos: game.videos.select((video) => ({ key: video.video_id })),
				cover: game.cover.$all,
			}))
			.execute();

		expect(rows[0]).toEqual({
			title: "Halo",
			coverId: 9,
			art: { url: "co1" },
			labels: ["Trailer"],
			companies: ["Bungie", "343"],
			videos: [{ key: "abc" }, { key: "def" }],
			cover: { id: 9, image_id: "co1" },
		});
		expect(rows[1]).toEqual({
			title: "Unknown",
			coverId: undefined,
			art: { url: undefined },
			labels: undefined,
			companies: undefined,
			videos: undefined,
			cover: undefined,
		});
	});

	test("asks for each field once", () => {
		const { client } = setup();
		expect(
			client.games
				.query()
				.select((game) => ({ a: game.name, b: { c: game.name } }))
				.raw(),
		).toBe("fields name;");
	});

	test("is replaced by a later fields()", async () => {
		const { client } = setup([[{ id: 1, name: "Halo" }]]);
		await expect(
			client.games
				.query()
				.select((game) => ({ title: game.name }))
				.fields("name")
				.execute(),
		).resolves.toEqual([{ id: 1, name: "Halo" }]);
	});

	test("rejects values that are not fields", () => {
		const { client } = setup();
		// @ts-expect-error a plain value is not a field
		expect(() => client.games.query().select(() => ({ a: 1 }))).toThrow(
			ValidationError,
		);
		expect(() => client.games.query().select(() => ({}))).toThrow(
			ValidationError,
		);
	});
});

describe("where()", () => {
	const where = () => setup().client.games.query();

	test("keeps raw OR conditions from absorbing the others", () => {
		expect(
			where()
				.whereRaw("a = 1 | b = 2;")
				.where((game) => game.id.eq(5))
				.raw(),
		).toBe("fields *;\nwhere (a = 1 | b = 2) & id = 5;");
		expect(
			where()
				.where((game, { and, raw }) => and(raw("a = 1 | b = 2"), game.id.eq(5)))
				.raw(),
		).toContain("where ((a = 1 | b = 2) & id = 5);");
	});

	test("answers an empty in() without a request", async () => {
		const context = setup();
		const { client } = context;
		const query = client.games.query().where((game) => game.id.in([]));

		await expect(query.execute()).resolves.toEqual([]);
		await expect(query.first()).resolves.toBeNull();
		await expect(query.count()).resolves.toBe(0);
		await expect(query.exists()).resolves.toBe(false);
		await expect(query.paginate().all()).resolves.toEqual([]);
		expect(context.igdb).toHaveLength(0);
		expect(query.raw()).toBe("fields *;\nwhere id = 0;");
	});

	test("folds empty lists into the surrounding condition", () => {
		const raw = (build: Parameters<ReturnType<typeof where>["where"]>[0]) =>
			where().where(build).raw();

		expect(raw((game) => game.id.notIn([]))).toBe("fields *;");
		expect(raw((game, { or }) => or(game.id.in([]), game.id.eq(1)))).toBe(
			"fields *;\nwhere (id = 1);",
		);
		expect(raw((game, { or }) => or(game.id.notIn([]), game.id.eq(1)))).toBe(
			"fields *;",
		);
		expect(raw((game, { and }) => and(game.id.in([]), game.id.eq(1)))).toBe(
			"fields *;\nwhere id = 0;",
		);
		expect(raw((_, { or }) => or())).toBe("fields *;\nwhere id = 0;");
		expect(raw((game) => game.platforms.exact([]))).toBe(
			"fields *;\nwhere platforms = null;",
		);
	});

	test("sends dates as Unix seconds", () => {
		expect(
			where()
				.where((game) =>
					game.first_release_date.gte(new Date("2024-01-01T00:00:00.900Z")),
				)
				.raw(),
		).toContain("first_release_date >= 1704067200;");
	});

	test("rejects values IGDB cannot compare", () => {
		for (const value of [undefined, Number.NaN, new Date("nope"), {}]) {
			expect(() =>
				where().where((game) => game.id.eq(value as number)),
			).toThrow(ValidationError);
		}
		expect(() => where().whereRaw(" ; ")).toThrow(ValidationError);
	});
});

describe("limits and paging", () => {
	const page = (from: number, size: number) =>
		Array.from({ length: size }, (_, index) => ({ id: from + index }));

	test("rejects limits and offsets that are not whole numbers in range", () => {
		const query = setup().client.games.query();
		for (const limit of [0, 501, 1.5, Number.NaN]) {
			expect(() => query.limit(limit)).toThrow(ValidationError);
		}
		for (const offset of [-1, 0.5, Number.NaN]) {
			expect(() => query.offset(offset)).toThrow(ValidationError);
		}
		expect(() => query.paginate({ pageSize: 501 })).toThrow(ValidationError);
	});

	test("paginate() yields records and stops after a short page", async () => {
		const context = setup([page(1, 2), page(3, 1)]);
		const ids: Array<number> = [];
		for await (const game of context.client.games
			.query()
			.paginate({ pageSize: 2 })) {
			ids.push(game.id);
		}
		expect(ids).toEqual([1, 2, 3]);
		expect(context.queries).toEqual([
			"fields *;\nsort id asc;\nlimit 2;\noffset 0;",
			"fields *;\nsort id asc;\nlimit 2;\noffset 2;",
		]);
	});

	test("paginate() treats limit() as the total", async () => {
		const context = setup([
			({ body }) => {
				const [, limit, offset] =
					/limit (\d+);\noffset (\d+);/.exec(String(body)) ?? [];
				return Response.json(page(Number(offset), Number(limit)));
			},
		]);
		const query = context.client.games.query().limit(5).offset(10);

		expect(await query.paginate({ pageSize: 2 }).all()).toHaveLength(5);
		expect(context.queries.map((query) => query.split("\n").at(-2))).toEqual([
			"limit 2;",
			"limit 2;",
			"limit 1;",
		]);
		expect(await query.paginate({ pageSize: 50 }).all()).toHaveLength(5);
	});

	test("paginate() keeps the caller's order and never sorts a search", async () => {
		const context = setup([[]]);
		const { games } = context.client;
		await games
			.query()
			.sort((game) => game.rating, "desc")
			.paginate()
			.all();
		await games.search("zelda").paginate().all();
		await games.query().apicalypse("sort name asc").paginate().all();

		expect(context.queries[0]).toContain("sort rating desc;");
		expect(context.queries[1]).not.toContain("sort");
		expect(context.queries[1]).toContain("limit 500;");
		expect(context.queries[2]?.match(/sort/g)).toHaveLength(1);
	});

	test("findMany() and search() default to 50 records", () => {
		const { games } = setup().client;
		expect(games.findMany().raw()).toContain("limit 50;");
		expect(games.search("zelda").raw()).toContain("limit 50;");
		expect(games.findMany().limit(5).raw()).toContain("limit 5;");
	});
});

describe("find helpers", () => {
	test("findById() and findBySlug() fetch the given fields", async () => {
		const context = setup([[{ id: 1, name: 'Say "hi"' }]]);
		await context.client.games.findById(1, { fields: ["name"] });
		await context.client.games.findBySlug('say-"hi"');
		expect(context.queries).toEqual([
			"fields name;\nwhere id = 1;\nlimit 1;",
			'fields *;\nwhere slug = "say-\\"hi\\"";\nlimit 1;',
		]);
	});

	test("findById() names the endpoint when nothing matches", async () => {
		const { client } = setup([[]]);
		await expect(client.games.findById(7)).rejects.toMatchObject({
			name: "NotFoundError",
			status: 404,
			message: "No /games record with id = 7",
		});
		await expect(client.games.query().firstOrThrow()).rejects.toThrow(
			"No /games record matches",
		);
		expect(() => client.games.findById(Number.NaN)).toThrow(ValidationError);
	});

	test("findByIds() batches, drops duplicates, and keeps the order", async () => {
		const ids = Array.from({ length: 1001 }, (_, index) => 1001 - index);
		const context = setup([
			({ body }) => {
				const list = /id = \((.*)\)/.exec(String(body))?.[1] ?? "";
				const found = list.split(",").map(Number);
				return Response.json(
					found
						.filter((id) => id !== 3)
						.map((id) => ({ id }))
						.reverse(),
				);
			},
		]);
		const rows = await context.client.games.findByIds([...ids, 1001], {
			fields: ["name"],
		});

		expect(context.queries).toHaveLength(3);
		expect(rows.map(({ id }) => id)).toEqual(ids.filter((id) => id !== 3));
		await expect(context.client.games.findByIds([])).resolves.toEqual([]);
	});

	test("exists() asks for a single id", async () => {
		const context = setup([[{ id: 1 }], []]);
		const query = context.client.games.query().where((game) => game.id.eq(1));
		await expect(query.exists()).resolves.toBe(true);
		await expect(query.exists()).resolves.toBe(false);
		expect(context.queries[0]).toBe("fields id;\nwhere id = 1;\nlimit 1;");
	});

	test("search() is refused where IGDB has none", () => {
		const { client } = setup();
		expect(() => client.companies.search("Nintendo")).toThrow(ValidationError);
	});
});

describe("multi-query", () => {
	test("returns shaped results by name", async () => {
		const { client } = setup([
			[
				{ name: "count", count: 3 },
				{ name: "top", result: [{ id: 1, name: "Halo" }] },
			],
		]);
		const query = client
			.multiQueryBuilder()
			.query("games", "top", (games) =>
				games.select((game) => ({ title: game.name })),
			)
			.query("games", "none", (games) => games.where((game) => game.id.in([])))
			.count("platforms", "count");

		await expect(client.multiQuery(query)).resolves.toEqual({
			top: [{ title: "Halo" }],
			none: [],
			count: 3,
		});
	});

	test("rejects an 11th query, unnamed queries, and repeated names", () => {
		let builder: MultiQueryBuilder<unknown> = new MultiQueryBuilder();
		for (let index = 0; index < 10; index++) {
			builder = builder.count("games", `count-${index}`);
		}
		expect(() => builder.count("games", "one-more")).toThrow(ValidationError);
		expect(() => new MultiQueryBuilder().count("games", " ")).toThrow(
			ValidationError,
		);
		expect(() =>
			new MultiQueryBuilder().count("games", "a").count("genres", "a"),
		).toThrow(ValidationError);
	});
});
