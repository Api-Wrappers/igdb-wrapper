# Getting Started

## Install

```bash
npm install @api-wrappers/igdb-wrapper
```

You need Node.js 22 or newer, or Bun.

## Get credentials

IGDB belongs to Twitch, so its credentials come from a free Twitch account.

1. Go to [dev.twitch.tv/console/apps](https://dev.twitch.tv/console/apps) and log in. Twitch asks you to turn on two-factor authentication first.
2. Click **Register Your Application**
3. Set the OAuth redirect URL to `http://localhost` (not used, just required)
4. Copy your **Client ID** and generate a **Client Secret**

Keep them in environment variables, and out of your repository.

```bash
# .env
TWITCH_CLIENT_ID=your_client_id_here
TWITCH_CLIENT_SECRET=your_client_secret_here
```

## Create a client

Create one client and use it across your app. It gets a Twitch token when it needs one, and replaces it when it expires.

```ts
import { IGDBClient } from "@api-wrappers/igdb-wrapper";

const client = new IGDBClient({
  clientId: process.env.TWITCH_CLIENT_ID!,
  clientSecret: process.env.TWITCH_CLIENT_SECRET!,
});
```

Call `client.dispose()` when you no longer need it, so its plugins can clean up.

## Your first query

```ts
const topGames = await client.games
  .query()
  .select((game) => ({
    id: game.id,
    name: game.name,
    rating: game.rating,
    releaseDate: game.first_release_date,
  }))
  .where((game) => game.rating.gte(90))
  .sort((game) => game.rating, "desc")
  .limit(5)
  .execute();

for (const game of topGames) {
  console.log(`${game.name}: ${game.rating}`);
}
```

Each record has exactly the shape you wrote in `.select()`. Fields IGDB may leave out, such as `rating`, are typed as possibly `undefined`.

## Search

Use `.search()` when you want IGDB's full-text search:

```ts
const games = await client.games
  .search("metroid")
  .select((game) => ({
    name: game.name,
    slug: game.slug,
    rating: game.rating,
  }))
  .limit(10)
  .execute();
```

`endpoint.search(term)` returns 50 records unless you set a limit.

## Raw APICalypse

When the builder is in the way, write a condition or the whole request yourself:

```ts
const games = await client.games
  .query()
  .fields("name", "platforms.name", "cover.image_id")
  .whereRaw("platforms = {48,6}")
  .limit(10)
  .execute();

const rawGames = await client.games.request(`
fields name,platforms.name;
where platforms = {48,6};
limit 10;
`);
```

## Next

- [Querying](./querying.md): fields, filters, paging, and multi-query
- [Examples](./examples.md): detail page, images, release dates, and syncing
- [Endpoints](./endpoints.md): everything you can query
- [Error Handling](./error-handling.md)
