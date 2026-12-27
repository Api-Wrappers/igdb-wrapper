# API Reference

Every method that sends a request takes `IGDBRequestOptions` last: `signal`, `timeoutMs`, `deadlineMs`, `cache` and `tags`.

## IGDBClient

| Member | Returns |
|---|---|
| `games`, `platforms`, ... | An `IGDBEndpoint` for [each endpoint](./endpoints.md) |
| `endpoint(path)` | `IGDBEndpoint` |
| `request(path, query, options?)` | `Promise<Array<T>>` |
| `count(path, query?, options?)` | `Promise<number>` |
| `meta(path, options?)` | `Promise<Array<MetaField>>` |
| `requestProtobuf(path, query, options?)` | `Promise<ArrayBuffer>` |
| `multiQueryBuilder()` | `MultiQueryBuilder` |
| `multiQuery(builder, options?)` | An object of results by query name |
| `multiQuery(body, options?)` | `Promise<Array<MultiQueryResult>>` |
| `createWebhook(path, { url, secret, method }, options?)` | `Promise<Webhook>` |
| `listWebhooks(options?)` | `Promise<Array<Webhook>>` |
| `getWebhook(id, options?)`, `deleteWebhook(id, options?)` | `Promise<Webhook>` |
| `testWebhook(path, webhookId, entityId, options?)` | `Promise<unknown>` |
| `dispose()` | `Promise<void>` |

Settings are in [Configuration](./configuration.md).

## IGDBEndpoint

| Member | Returns |
|---|---|
| `path` | `string` |
| `query()`, `findMany()`, `search(term)` | `QueryBuilder` |
| `findById(id, { fields, ...options }?)` | The record |
| `findBySlug(slug, { fields, ...options }?)` | The record |
| `findByIds(ids, { fields, ...options }?)` | The records, in the order of `ids` |
| `request(query, options?)` | `Promise<Array<T>>` |
| `count(query?, options?)` | `Promise<number>` |
| `meta(options?)` | `Promise<Array<MetaField>>` |
| `requestProtobuf(query, options?)` | `Promise<ArrayBuffer>` |

## QueryBuilder

`QueryBuilder<TModel, TShape>` reads records of `TModel` and returns them as `TShape`. See [Querying](./querying.md).

| Member | |
|---|---|
| `fields(...paths)` | IGDB field paths |
| `select((record) => shape)` | Your own shape |
| `exclude(...paths)` | Fields to leave out of `*` |
| `where((record, { or, and, raw }) => conditions)` | One condition or a list |
| `whereRaw(condition)` | An APICalypse condition |
| `sort((record) => field, "asc" \| "desc")` | Ascending by default |
| `limit(n)`, `offset(n)`, `search(term)` | |
| `apicalypse(clause)` | Appends a raw clause |
| `execute(options?)` | `Promise<Array<TShape>>` |
| `first(options?)` | `Promise<TShape \| null>` |
| `firstOrThrow(options?)` | `Promise<TShape>` |
| `exists(options?)` | `Promise<boolean>` |
| `count(options?)` | `Promise<number>` |
| `paginate({ pageSize, ...options }?)` | A `Paginator`: iterate it, or call `.pages()` or `.all()` |
| `raw()`, `inspect()` | The compiled query |
| `explain()`, `debug()` | Log the query and return the builder |

## MultiQueryBuilder

| Member | |
|---|---|
| `query(endpoint, name, build)` | Adds a query. `endpoint` is a client property or a path. |
| `count(endpoint, name, build?)` | Adds a count |
| `raw()`, `inspect()` | The compiled body |

## Helpers

| Function | |
|---|---|
| `buildImageUrl(image, { size, retina, extension }?)` | An image URL from an id or a record |
| `getFirstRelease(game)` | A game's first release, with its real precision |
| `readReleaseDate(releaseDate)` | The same for one `release_dates` record |
| `getWebsiteUrl(websites, type?)` | A game's official site, or another type of link |
| `getExternalGameId(externalGames, source)` | A game's id in another store |
| `verifyWebhookSecret(headers, secret)` | Whether a webhook call came from IGDB |
| `createTagNumber(type, id)` | A number for the `tags` field |

`IGDB_IMAGE_SIZES`, `IGDB_WEBSITE_TYPES`, `IGDB_EXTERNAL_GAME_SOURCES` and `IGDB_TAG_TYPE_IDS` hold the known values.

## Types

Every IGDB record type is exported, such as `Game`, `Company` and `ReleaseDate`. These describe records with every relation expanded. `AllFields<Game>` is a record fetched with `*`, where relations are ids, and `SelectedFields<Game, ["name", "cover.image_id"]>` is what those paths return.
