import { describe, expect, test } from "bun:test";
import {
	buildImageUrl,
	getExternalGameId,
	getFirstRelease,
	getWebsiteUrl,
	readReleaseDate,
	verifyWebhookSecret,
} from "../index";

describe("release dates", () => {
	const NEW_YEARS_EVE_2027 = Date.UTC(2027, 11, 31) / 1000;

	test("keep the precision IGDB has", () => {
		const read = (format: number, rest = {}) =>
			readReleaseDate({
				date: NEW_YEARS_EVE_2027,
				date_format: { id: format },
				...rest,
			});

		expect(read(0)).toEqual({
			precision: "day",
			year: 2027,
			month: 12,
			day: 31,
			date: new Date(NEW_YEARS_EVE_2027 * 1000),
		});
		expect(read(1, { y: 2027, m: 3 })).toEqual({
			precision: "month",
			year: 2027,
			month: 3,
		});
		expect(read(2)).toEqual({ precision: "year", year: 2027 });
		expect(read(6)).toEqual({ precision: "quarter", year: 2027, quarter: 4 });
		expect(read(7)).toEqual({ precision: "tbd" });
	});

	test("read unexpanded and old-style formats", () => {
		expect(readReleaseDate({ y: 2027, date_format: 2 }).precision).toBe("year");
		expect(readReleaseDate({ y: 2027, category: 3 })).toEqual({
			precision: "quarter",
			year: 2027,
			quarter: 1,
		});
		expect(readReleaseDate({}).precision).toBe("tbd");
	});

	test("getFirstRelease() uses the matching release", () => {
		const game = {
			first_release_date: NEW_YEARS_EVE_2027,
			release_dates: [
				{ date: 1, date_format: 0 },
				{ date: NEW_YEARS_EVE_2027, date_format: 2 },
			],
		};
		expect(getFirstRelease(game)).toEqual({ precision: "year", year: 2027 });
		expect(getFirstRelease({ release_dates: [{ date_format: 7 }] })).toEqual({
			precision: "tbd",
		});
		expect(getFirstRelease({ first_release_date: NEW_YEARS_EVE_2027 })).toEqual(
			{ precision: "year", year: 2027 },
		);
	});
});

test("image URLs accept an id or a record, and nothing", () => {
	expect(buildImageUrl({ image_id: "co1" }, { size: "cover_big" })).toBe(
		"https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg",
	);
	expect(buildImageUrl(undefined)).toBeUndefined();
	expect(buildImageUrl({})).toBeUndefined();
});

test("store ids and websites are found by type, expanded or not", () => {
	const external = [
		{ uid: "1", external_game_source: 5 },
		{ uid: "2", external_game_source: { id: 1 } },
	];
	expect(getExternalGameId(external, "steam")).toBe("2");
	expect(getExternalGameId(external, "gog")).toBe("1");
	expect(getExternalGameId(undefined, "epic")).toBeUndefined();

	const websites = [
		{ url: "https://wiki.test", type: 2 },
		{ url: "https://game.test", type: { id: 1 } },
		{ url: "https://steam.test", category: 13 },
	];
	expect(getWebsiteUrl(websites)).toBe("https://game.test");
	expect(getWebsiteUrl(websites, "steam")).toBe("https://steam.test");
});

test("webhook secrets are checked", () => {
	const secret = "s3cret";
	expect(verifyWebhookSecret(new Headers({ "X-Secret": secret }), secret)).toBe(
		true,
	);
	expect(verifyWebhookSecret({ "x-secret": secret }, secret)).toBe(true);
	expect(verifyWebhookSecret({ "X-Secret": "s3cre7" }, secret)).toBe(false);
	expect(verifyWebhookSecret({ "x-secret": "s3crets3cret" }, secret)).toBe(
		false,
	);
	expect(verifyWebhookSecret({}, secret)).toBe(false);
	expect(verifyWebhookSecret({ "x-secret": "" }, "")).toBe(false);
});
