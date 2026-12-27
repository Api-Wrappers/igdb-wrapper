<h1 align="center">@api-wrappers/igdb-wrapper</h1>

<p align="center">
  A type-safe IGDB client for TypeScript, with a query builder instead of APICalypse strings.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@api-wrappers/igdb-wrapper"><img alt="npm version" src="https://img.shields.io/npm/v/@api-wrappers/igdb-wrapper"></a>
  <a href="https://www.npmjs.com/package/@api-wrappers/igdb-wrapper"><img alt="npm downloads" src="https://img.shields.io/npm/dm/@api-wrappers/igdb-wrapper"></a>
  <a href="https://github.com/Api-Wrappers/igdb-wrapper/blob/main/LICENSE"><img alt="license" src="https://img.shields.io/npm/l/@api-wrappers/igdb-wrapper"></a>
  <a href="https://github.com/Api-Wrappers/igdb-wrapper/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Api-Wrappers/igdb-wrapper/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/Api-Wrappers/igdb-wrapper/stargazers"><img alt="GitHub Repo stars" src="https://img.shields.io/github/stars/api-wrappers/igdb-wrapper"></a>
</p>

Query [IGDB](https://api-docs.igdb.com/), Twitch's game database: games, platforms, companies, release dates, and every other endpoint.

- Results have exactly the type of the fields you asked for, and misspelled fields do not compile.
- Gets and renews the Twitch token by itself.
- Stays within IGDB's rate limit, and retries failed requests.
- Helpers for images, release dates, store ids, and webhooks.

> Upgrading from 1.x? See [Migrating to 2.0](./docs/migrating-to-v2.md).

## Install

```bash
npm install @api-wrappers/igdb-wrapper
```

Works with Node.js 22 or newer, and Bun. Use it on a server: the Twitch client secret must not reach a browser.

## Quick start

Create an app in the [Twitch Developer Console](https://dev.twitch.tv/console/apps) for a client id and secret.

```ts
import { buildImageUrl, IGDBClient } from "@api-wrappers/igdb-wrapper";

const client = new IGDBClient({
  clientId: process.env.TWITCH_CLIENT_ID!,
  clientSecret: process.env.TWITCH_CLIENT_SECRET!,
});

const games = await client.games
  .query()
  .fields("name", "rating", "cover.image_id")
  .where((game) => [game.rating_count.gte(100), game.platforms.in([6])])
  .sort((game) => game.rating, "desc")
  .limit(5)
  .execute();

for (const game of games) {
  console.log(game.name, game.rating, buildImageUrl(game.cover, { size: "cover_big" }));
}
```

Prefer your own shape? Use `select()`:

```ts
const games = await client.games
  .search("zelda")
  .select((game) => ({
    title: game.name,
    art: game.cover.image_id,
    platforms: game.platforms.name,
  }))
  .execute();
// { title: string; art: string | undefined; platforms: string[] | undefined }[]
```

Know which game you want?

```ts
const game = await client.games.findBySlug("elden-ring", {
  fields: ["name", "summary", "genres.name"],
});
const library = await client.games.findByIds([1942, 1020]);
```

Every IGDB endpoint is a property of the client: `client.platforms`, `client.companies`, `client.releaseDates` and [the rest](./docs/endpoints.md).

## Errors

```ts
import { isNotFoundError, isRateLimitError } from "@api-wrappers/igdb-wrapper";

try {
  await client.games.findById(1942);
} catch (error) {
  if (isNotFoundError(error)) console.log("No such game");
  else if (isRateLimitError(error)) console.log(error.retryAfterMs);
  else throw error;
}
```

Errors keep the HTTP status and IGDB's explanation. See [Error Handling](./docs/error-handling.md).

## Cancel and time limits

Every method that sends a request takes options last:

```ts
await client.games.search("zelda").execute({
  signal: AbortSignal.timeout(10_000),
  timeoutMs: 3_000,
});
```

## Paging

```ts
const query = client.games.query().fields("name").where((game) => game.rating.gte(90));

for await (const game of query.paginate()) {
  console.log(game.name);
}
```

## Caching

```ts
import { createCachePlugin, IGDBClient } from "@api-wrappers/igdb-wrapper";

const client = new IGDBClient({
  clientId: "...",
  clientSecret: "...",
  plugins: [createCachePlugin({ methods: ["GET", "POST"], ttlMs: 60_000 })],
});
```

## Docs

| | |
|---|---|
| [Getting Started](./docs/getting-started.md) | Credentials and a first query |
| [Querying](./docs/querying.md) | Fields, filters, paging, multi-query |
| [Examples](./docs/examples.md) | Detail page, images, release dates, platform ids, syncing, webhooks |
| [Endpoints](./docs/endpoints.md) | Every endpoint, and raw access |
| [Error Handling](./docs/error-handling.md) | Error types and what is retried |
| [Configuration](./docs/configuration.md) | Limits, caching, shared tokens, testing |
| [API Reference](./docs/api-reference.md) | Method signatures |
| [Migrating to 2.0](./docs/migrating-to-v2.md) | Every breaking change |
| [Scripts](./examples/README.md) | Examples you can run |
| [Roadmap](./ROADMAP.md) and [Contributing](./CONTRIBUTING.md) | |

Using an AI coding tool? Point it at [llms.txt](./llms.txt).

## License

MIT. See [LICENSE](./LICENSE).

<br/>

# ❤️

<p align="center">
<a target="_blank" href="https://tdanks.com/mental-health/quote">
❤️ Reminder that <strong><i>you are great, you are enough, and your presence is valued.</i></strong> If you are struggling with your mental health, please reach out to someone you love and consult a professional. You are not alone. ❤️
</a>
</p>
