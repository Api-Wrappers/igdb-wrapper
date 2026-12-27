import { createClient } from "./client";

const client = createClient();

try {
	const query = client
		.multiQueryBuilder()
		.query(client.games, "Top Games", (games) =>
			games
				.fields("name", "rating")
				.where((game) => game.rating_count.gte(500))
				.sort((game) => game.rating, "desc")
				.limit(5),
		)
		.count(client.platforms, "Platform Count");

	const results = await client.multiQuery(query);

	console.log("Platforms:", results["Platform Count"]);
	for (const game of results["Top Games"]) {
		console.log(game.name, game.rating);
	}
} finally {
	await client.dispose();
}
