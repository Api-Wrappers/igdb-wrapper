import {
	buildImageUrl,
	getExternalGameId,
	getFirstRelease,
	isNotFoundError,
} from "@api-wrappers/igdb-wrapper";
import { createClient } from "./client";

const client = createClient();
const slug = process.argv[2] ?? "elden-ring";

try {
	const game = await client.games.findBySlug(slug, {
		fields: [
			"name",
			"summary",
			"rating",
			"cover.image_id",
			"genres.name",
			"first_release_date",
			"release_dates.date",
			"release_dates.date_format",
			"release_dates.y",
			"release_dates.m",
			"external_games.uid",
			"external_games.external_game_source",
		],
	});
	const release = getFirstRelease(game);

	console.log(game.name);
	console.log("Rating:", game.rating?.toFixed(0) ?? "unrated");
	console.log(
		"Released:",
		release?.precision === "day"
			? release.date.toISOString().slice(0, 10)
			: (release?.precision ?? "unknown"),
	);
	console.log("Genres:", game.genres?.map((genre) => genre.name).join(", "));
	console.log(
		"Cover:",
		buildImageUrl(game.cover, { size: "cover_big" }) ?? "none",
	);
	console.log(
		"Steam app:",
		getExternalGameId(game.external_games, "steam") ?? "none",
	);
	console.log(`\n${game.summary}`);
} catch (error) {
	if (!isNotFoundError(error)) throw error;
	console.log(`No game with the slug "${slug}"`);
} finally {
	await client.dispose();
}
