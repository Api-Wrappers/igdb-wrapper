# Examples

These assume a `client`, as in [Getting Started](./getting-started.md). Runnable files are in [`examples/`](../examples).

## Game detail page

Everything for one page in one request, with cover art and a release date that is honest about its precision.

```ts
import {
  buildImageUrl,
  getExternalGameId,
  getFirstRelease,
  getWebsiteUrl,
} from "@api-wrappers/igdb-wrapper";

const game = await client.games.findBySlug("elden-ring", {
  fields: [
    "name",
    "summary",
    "cover.image_id",
    "screenshots.image_id",
    "genres.name",
    "involved_companies.developer",
    "involved_companies.company.name",
    "first_release_date",
    "release_dates.date",
    "release_dates.date_format",
    "release_dates.y",
    "release_dates.m",
    "websites.url",
    "websites.type",
    "external_games.uid",
    "external_games.external_game_source",
  ],
});

const page = {
  title: game.name,
  summary: game.summary,
  cover: buildImageUrl(game.cover, { size: "cover_big", retina: true }),
  screenshots: game.screenshots?.map((image) =>
    buildImageUrl(image, { size: "screenshot_big" }),
  ),
  genres: game.genres?.map((genre) => genre.name),
  developers: game.involved_companies
    ?.filter((entry) => entry.developer)
    .map((entry) => entry.company?.name),
  release: getFirstRelease(game),
  officialSite: getWebsiteUrl(game.websites),
  steamAppId: getExternalGameId(game.external_games, "steam"),
};
```

## Release dates

IGDB stores a placeholder day for vague dates: a game due "2027" has the timestamp of 31 December 2027. `getFirstRelease()` and `readReleaseDate()` return the real precision:

```ts
import { type IGDBRelease } from "@api-wrappers/igdb-wrapper";

function label(release: IGDBRelease): string {
  switch (release.precision) {
    case "day":
      return release.date.toLocaleDateString("en-GB", { timeZone: "UTC" });
    case "month":
      return `${release.month}/${release.year}`;
    case "quarter":
      return `Q${release.quarter} ${release.year}`;
    case "year":
      return String(release.year);
    case "tbd":
      return "To be announced";
  }
}
```

## Image URLs

`buildImageUrl()` takes an image id, or a record with one. It returns `undefined` when there is no image, so it is safe on optional covers.

```ts
import { buildImageUrl } from "@api-wrappers/igdb-wrapper";

const [game] = await client.games.search("hades").fields("cover.image_id").execute();

const card = buildImageUrl(game?.cover, { size: "cover_big" });
const sharp = buildImageUrl(game?.cover, { size: "cover_big", retina: true });
const webp = buildImageUrl(game?.cover, { size: "720p", extension: "webp" });
```

| Size | Pixels | Good for |
|---|---|---|
| `micro` | 35 x 35 | Inline icons |
| `thumb` (default) | 90 x 90 | Small lists |
| `cover_small` | 90 x 128 | Compact cards |
| `cover_big` | 264 x 374 | Cover grids |
| `logo_med` | 284 x 160 | Logos |
| `screenshot_med` | 569 x 320 | Thumbnails |
| `screenshot_big` | 889 x 500 | Galleries |
| `screenshot_huge` | 1280 x 720 | Large views |
| `720p`, `1080p` | up to 1280 x 720, 1920 x 1080 | Backgrounds |

`retina: true` doubles the size. Extensions are `jpg` (default), `png` for transparency, and `webp`.

## A page of results with a total

```ts
const pageSize = 20;
const pageIndex = 0;

const query = client.games
  .query()
  .fields("name", "rating")
  .where((game) => game.rating_count.gte(100))
  .sort((game) => game.rating, "desc");

const [games, total] = await Promise.all([
  query.limit(pageSize).offset(pageIndex * pageSize).execute(),
  query.count(),
]);
```

## Match games from another store

```ts
import { IGDB_EXTERNAL_GAME_SOURCES } from "@api-wrappers/igdb-wrapper";

const steamAppIds = ["1245620", "1145360"];

const matches = client.externalGames
  .query()
  .fields("uid", "game.name")
  .where((entry) => [
    entry.external_game_source.eq(IGDB_EXTERNAL_GAME_SOURCES.steam),
    entry.uid.in(steamAppIds),
  ]);

const byAppId = new Map<string | undefined, string | undefined>();
for await (const { uid, game } of matches.paginate()) {
  byAppId.set(uid, game?.name);
}
```

## Search as the user types

Cancel the request for the previous keystroke:

```ts
let current: AbortController | undefined;

async function search(term: string) {
  current?.abort();
  current = new AbortController();
  return client.games
    .search(term)
    .fields("name", "cover.image_id")
    .limit(10)
    .execute({ signal: current.signal });
}
```

## Webhooks

```ts
import { verifyWebhookSecret } from "@api-wrappers/igdb-wrapper";

const secret = process.env.IGDB_WEBHOOK_SECRET!;

await client.createWebhook("games", {
  method: "update",
  secret,
  url: "https://example.com/igdb",
});

export async function POST(request: Request): Promise<Response> {
  if (!verifyWebhookSecret(request.headers, secret)) {
    return new Response(null, { status: 401 });
  }
  const game: { id: number } = await request.json();
  console.log("Updated", game.id);
  return new Response();
}
```

IGDB turns a webhook off after 5 failed deliveries. Register it again to turn it back on.
