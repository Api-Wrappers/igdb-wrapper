import { createClient } from "./client";

const client = createClient();

try {
	const games = await client.games
		.query()
		.fields("name", "platforms.name", "genres.name", "cover.image_id")
		.where((game) => game.rating.gte(80))
		.whereRaw("platforms = {48,6} & rating_count > 50")
		.sort((game) => game.rating, "desc")
		.limit(10)
		.execute();

	for (const game of games) {
		const genres = game.genres?.map((genre) => genre.name).join(", ");
		console.log(`${game.name} (${genres ?? "no genres"})`);
	}
} finally {
	await client.dispose();
}
