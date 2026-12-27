import { expect, expectTypeOf, test } from "bun:test";
import type { AgeRating, Game, IGDBAnyEntity, IGDBEntity } from "../index";
import { MultiQueryBuilder } from "../index";
import { setup } from "./support";

const { client } = setup();
const games = client.games.query();

type Row<T extends { execute(): Promise<Array<unknown>> }> = Awaited<
	ReturnType<T["execute"]>
>[number];

test("types without a selection hold relation ids", () => {
	type All = Row<typeof games>;
	expectTypeOf<All["cover"]>().toEqualTypeOf<number | undefined>();
	expectTypeOf<All["genres"]>().toEqualTypeOf<Array<number> | undefined>();
	expectTypeOf<All["tags"]>().toEqualTypeOf<Array<number> | undefined>();
	expectTypeOf<All["name"]>().toEqualTypeOf<string>();
	expectTypeOf<All["summary"]>().toEqualTypeOf<string | undefined>();
	expect(games.raw()).toBe("fields *;");
});

test("fields() types follow the paths", () => {
	const query = games.fields(
		"name",
		"cover.image_id",
		"videos.name",
		"genres.*",
		"parent_game",
		"involved_companies.company.name",
	);
	expectTypeOf<Row<typeof query>>().toEqualTypeOf<{
		id: number;
		name: string;
		cover?: { id: number; image_id?: string };
		videos?: Array<{ id: number; name?: string }>;
		genres?: Array<{
			id: number;
			name: string;
			slug: string;
			url?: string;
			checksum?: string;
			created_at?: number;
			updated_at?: number;
		}>;
		parent_game?: number;
		involved_companies?: Array<{
			id: number;
			company?: { id: number; name?: string };
		}>;
	}>();
	expect(query.raw()).toContain("fields name,cover.image_id,videos.name");
});

test("fields() accepts comma lists, wildcards with expansions, and constants", () => {
	const list = games.fields("name, cover.image_id");
	expectTypeOf<Row<typeof list>["cover"]>().toEqualTypeOf<
		{ id: number; image_id?: string } | undefined
	>();

	const wildcard = games.fields("*", "cover.*");
	expectTypeOf<Row<typeof wildcard>["platforms"]>().toEqualTypeOf<
		Array<number> | undefined
	>();
	expectTypeOf<
		NonNullable<Row<typeof wildcard>["cover"]>["image_id"]
	>().toEqualTypeOf<string | undefined>();

	const FIELDS = ["name", "cover.image_id"] as const;
	const spread = games.fields("id", ...FIELDS);
	expectTypeOf<keyof Row<typeof spread>>().toEqualTypeOf<
		"id" | "name" | "cover"
	>();
	expect(list.raw()).toBe("fields name,cover.image_id;");
});

test("fields() gives the whole model for paths only known at runtime", () => {
	const paths: Array<string> = ["name"];
	const query = games.fields(...paths);
	expectTypeOf<Row<typeof query>>().toEqualTypeOf<Game>();
	expect(query.raw()).toBe("fields name;");
});

test("misspelled fields do not compile", () => {
	// @ts-expect-error Unknown field: nmae
	games.fields("nmae");
	// @ts-expect-error Unknown field: cover.imageid
	games.fields("name", "cover.imageid");
	// @ts-expect-error Unknown field: slugg
	games.fields("name, slugg");
	// @ts-expect-error a string has no fields of its own
	games.fields("name.length");
	// @ts-expect-error Unknown field: nmae
	const failed = client.games.findById(1, { fields: ["nmae"] });
	expect(failed).rejects.toThrow("No /games record");
});

test("select() types match what it returns", () => {
	const query = games.select((game) => ({
		title: game.name,
		rating: game.rating,
		art: game.cover.image_id,
		coverId: game.cover,
		cover: game.cover.$all,
		videoNames: game.videos.name,
		companies: game.involved_companies.company.name,
		genreIds: game.genres,
		tags: game.tags,
		nested: { slug: game.slug },
		videos: game.videos.select((video) => ({
			label: video.name,
			key: video.video_id,
		})),
		parent: game.parent_game.select((parent) => ({ title: parent.name })),
	}));
	type Selected = Row<typeof query>;
	expectTypeOf<Selected["title"]>().toEqualTypeOf<string>();
	expectTypeOf<Selected["rating"]>().toEqualTypeOf<number | undefined>();
	expectTypeOf<Selected["art"]>().toEqualTypeOf<string | undefined>();
	expectTypeOf<Selected["coverId"]>().toEqualTypeOf<number | undefined>();
	expectTypeOf<NonNullable<Selected["cover"]>["game"]>().toEqualTypeOf<
		number | undefined
	>();
	expectTypeOf<Selected["videoNames"]>().toEqualTypeOf<
		Array<string> | undefined
	>();
	expectTypeOf<Selected["companies"]>().toEqualTypeOf<
		Array<string> | undefined
	>();
	expectTypeOf<Selected["genreIds"]>().toEqualTypeOf<
		Array<number> | undefined
	>();
	expectTypeOf<Selected["tags"]>().toEqualTypeOf<Array<number> | undefined>();
	expectTypeOf<Selected["nested"]["slug"]>().toEqualTypeOf<string>();
	expectTypeOf<
		NonNullable<Selected["videos"]>[number]["label"]
	>().toEqualTypeOf<string | undefined>();
	expectTypeOf<
		NonNullable<Selected["parent"]>["title"]
	>().toEqualTypeOf<string>();
	expect(query.raw()).toContain("parent_game.name");
});

test("where() types follow the field", () => {
	const query = games.where((game) => [
		game.first_release_date.gte(new Date(0)),
		game.platforms.in([6]),
		game.platforms.name.eq("PC"),
		game.involved_companies.developer.eq(true),
	]);
	// @ts-expect-error name is a string
	games.where((game) => game.name.eq(5));
	// @ts-expect-error no such field
	expect(() => games.where((game) => game.nmae?.eq(5))).not.toThrow();
	expect(query.raw()).toContain("first_release_date >= 0");
});

test("endpoint() is typed by path and accepts a custom model", () => {
	const ratings = client.endpoint("age_ratings").query();
	expectTypeOf<Row<typeof ratings>["synopsis"]>().toEqualTypeOf<
		AgeRating["synopsis"]
	>();

	interface Row2 extends IGDBEntity {
		game: number;
	}
	const custom = client.endpoint<Row2>("involved_companies").query();
	expectTypeOf<Row<typeof custom>["game"]>().toEqualTypeOf<number>();

	const unknown = client.endpoint("brand_new").query().fields("anything.goes");
	expectTypeOf<Row<typeof unknown>>().toEqualTypeOf<IGDBAnyEntity>();
	expect(unknown.raw()).toBe("fields anything.goes;");
});

test("findBySlug() only accepts endpoints that have slugs", () => {
	// @ts-expect-error covers have no slug
	const failed = client.covers.findBySlug("x");
	expect(failed).rejects.toThrow("No /covers record");
});

test("multi-query results are typed by name", () => {
	const query = new MultiQueryBuilder()
		.query("games", "top", (query) => query.fields("name"))
		.query(client.platforms, "consoles", (query) =>
			query.select((platform) => ({ label: platform.abbreviation })),
		)
		.count("genres", "genres");
	type Results = ReturnType<typeof query.readResults>;
	expectTypeOf<Results["top"]>().toEqualTypeOf<
		Array<{ id: number; name: string }>
	>();
	expectTypeOf<Results["consoles"][number]["label"]>().toEqualTypeOf<
		string | undefined
	>();
	expectTypeOf<Results["genres"]>().toEqualTypeOf<number>();
	expect(query.inspect().blocks).toHaveLength(3);
});
