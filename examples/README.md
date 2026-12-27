# Examples

You need a client id and secret: see [Getting Started](../docs/getting-started.md#get-credentials).

```bash
export TWITCH_CLIENT_ID=your_client_id
export TWITCH_CLIENT_SECRET=your_client_secret
```

From this repository, build the package first:

```bash
bun install
bun run build
bun run examples/search-games.ts
```

In your own project, install `@api-wrappers/igdb-wrapper` and copy `client.ts` with the example you want.

| File | Shows |
|---|---|
| [`client.ts`](./client.ts) | Shared client creation and credential checks |
| [`game-detail.ts`](./game-detail.ts) | One game by slug, with its cover, release date, and store id |
| [`search-games.ts`](./search-games.ts) | Full-text search, typed selection, filters, and image URLs |
| [`paginated-browser.ts`](./paginated-browser.ts) | Immutable base queries, UI pagination, and counts |
| [`raw-apicalypse.ts`](./raw-apicalypse.ts) | Mixing typed filters with raw APICalypse fields |
| [`multi-query.ts`](./multi-query.ts) | Fetching multiple result blocks in one IGDB request |

More snippets are in [docs/examples.md](../docs/examples.md).
