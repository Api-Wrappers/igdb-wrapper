/** Ids of the most used `external_game_sources` records. */
export const IGDB_EXTERNAL_GAME_SOURCES = {
	steam: 1,
	gog: 5,
	youtube: 10,
	microsoft: 11,
	apple: 13,
	twitch: 14,
	android: 15,
	epic: 26,
	itch: 30,
	xboxMarketplace: 31,
	playstationStore: 36,
} as const;

export type IGDBExternalGameSource = keyof typeof IGDB_EXTERNAL_GAME_SOURCES;

/** Ids of the most used `website_types` records. */
export const IGDB_WEBSITE_TYPES = {
	official: 1,
	wikia: 2,
	wikipedia: 3,
	facebook: 4,
	twitter: 5,
	twitch: 6,
	instagram: 8,
	youtube: 9,
	iphone: 10,
	ipad: 11,
	android: 12,
	steam: 13,
	reddit: 14,
	itch: 15,
	epic: 16,
	gog: 17,
	discord: 18,
	bluesky: 19,
} as const;

export type IGDBWebsiteType = keyof typeof IGDB_WEBSITE_TYPES;

/** A relation, either as its id or expanded. */
type Reference = number | { id?: number };

/**
 * A game's id in another store, such as its Steam app id.
 * Needs `external_games.uid` and `external_games.external_game_source`.
 */
export function getExternalGameId(
	externalGames:
		| ReadonlyArray<{ uid?: string; external_game_source?: Reference }>
		| undefined,
	source: IGDBExternalGameSource,
): string | undefined {
	return externalGames?.find(
		(entry) =>
			toId(entry.external_game_source) === IGDB_EXTERNAL_GAME_SOURCES[source],
	)?.uid;
}

/**
 * The URL of a game's official website, or of another kind of link.
 * Needs `websites.url` and `websites.type`.
 */
export function getWebsiteUrl(
	websites:
		| ReadonlyArray<{ url?: string; type?: Reference; category?: number }>
		| undefined,
	type: IGDBWebsiteType = "official",
): string | undefined {
	return websites?.find(
		(site) => (toId(site.type) ?? site.category) === IGDB_WEBSITE_TYPES[type],
	)?.url;
}

function toId(reference: Reference | undefined): number | undefined {
	return typeof reference === "object" ? reference.id : reference;
}
