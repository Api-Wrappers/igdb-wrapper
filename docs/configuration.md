# Configuration

Only `clientId` and `clientSecret` are required.

```ts
import { IGDBClient } from "@api-wrappers/igdb-wrapper";

const client = new IGDBClient({
  clientId: process.env.TWITCH_CLIENT_ID!,
  clientSecret: process.env.TWITCH_CLIENT_SECRET!,
  timeoutMs: 10_000,
  retry: { maxAttempts: 5 },
});
```

| Option | Default | |
|---|---|---|
| `timeoutMs` | none | Limit for each attempt |
| `deadlineMs` | none | Limit for a whole call, with queueing and retries |
| `retry` | 3 attempts, from 300 ms, doubling | Merged over the default. `{ maxAttempts: 1 }` turns it off. |
| `rateLimit` | 4 a second, 8 at once | See below |
| `tokenStore` | in memory | See below |
| `plugins` | none | [api-core plugins](https://github.com/Api-Wrappers/api-core/blob/main/docs/guides/plugins.md) |
| `logger` | `console` | |
| `fetch`, `transport` | global `fetch` | Also used for Twitch token requests |

`signal`, `timeoutMs`, `deadlineMs`, `cache` and `tags` can also be set on a single call.

## Rate limiting

IGDB allows 4 requests a second and 8 open at once for each application. Clients with the same `clientId` share one limiter, so creating several does not break the limit.

Options in `rateLimit` are merged over those defaults and give the client a limiter of its own. Use them to leave room for another process using the same credentials:

```ts
import { IGDBClient } from "@api-wrappers/igdb-wrapper";

const client = new IGDBClient({
  clientId: "...",
  clientSecret: "...",
  rateLimit: { maxRequestsPerInterval: 2 },
});
```

`rateLimit: false` turns it off.

## Caching

Queries are POST requests, so tell the cache plugin to include them:

```ts
import { createCachePlugin, IGDBClient } from "@api-wrappers/igdb-wrapper";

const client = new IGDBClient({
  clientId: "...",
  clientSecret: "...",
  plugins: [createCachePlugin({ methods: ["GET", "POST"], ttlMs: 60_000 })],
});

await client.games.query().execute({ cache: { reload: true } });
```

Two identical queries at the same time then share one request. Webhook calls are never cached.

## Sharing the token

A token lasts about two months and is kept in memory. Serverless functions can share one through a store instead of requesting it on every cold start:

```ts
import { IGDBClient, type IGDBToken } from "@api-wrappers/igdb-wrapper";

declare const redis: {
  get(key: string): Promise<IGDBToken | null>;
  set(key: string, value: IGDBToken): Promise<void>;
};

const client = new IGDBClient({
  clientId: "...",
  clientSecret: "...",
  tokenStore: {
    get: () => redis.get("igdb-token"),
    set: (token) => redis.set("igdb-token", token),
  },
});
```

An expired or rejected token is ignored and replaced. The token is a credential, so keep the store private. An error thrown by the store fails the request.

## Testing your app

Pass a `transport` to answer without the network. It also receives the token request:

```ts
import { IGDBClient } from "@api-wrappers/igdb-wrapper";

const client = new IGDBClient({
  clientId: "test",
  clientSecret: "test",
  rateLimit: false,
  transport: {
    execute: async (request) =>
      request.url.includes("oauth2")
        ? Response.json({ access_token: "test", expires_in: 3600 })
        : Response.json([{ id: 1, name: "Halo" }]),
  },
});
```
