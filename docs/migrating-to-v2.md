# Migrating to 2.0

2.0 makes results match their types. Most code keeps working; the compiler points at most of what does not. **Check the first two sections by hand if your code uses `any` or plain JavaScript.**

Requires Node.js 22 or newer. The `typescript` peer dependency is gone.

## `select()` returns the shape you wrote

1.x used your shape only to choose fields, then returned IGDB's own record. The types were wrong whenever you renamed or restructured something.

```ts
const [game] = await client.games
  .query()
  .select((game) => ({ title: game.name, art: game.cover.image_id }))
  .execute();

// 1.x: { id, name, cover: { id, image_id } }, so game.title was undefined
// 2.0: { title, art }
console.log(game?.title, game?.art);
```

- `id` is only there if you select it.
- A relation on its own, such as `game.cover`, is its id.

**Lists need attention.** Reading through a list gives a list of values. Use `.select()` on the relation to get a list of objects:

```ts
const query = client.games.query().select((game) => ({
  // { name: string[] }, not a list of { name }
  names: { name: game.genres.name },
  // { name: string }[]
  genres: game.genres.select((genre) => ({ name: genre.name })),
}));
```

## `paginate()` yields records, not pages

```ts
// 1.x
for await (const page of client.games.query().paginate(100)) {
  for (const game of page) console.log(game.name);
}
```

```ts
for await (const game of client.games.query().paginate({ pageSize: 100 })) {
  console.log(game.name);
}

// Or whole pages
for await (const page of client.games.query().paginate().pages()) {
  console.log(page.length);
}
```

- `limit()` is now the total, across pages. 1.x ignored it.
- Without a sort or search, pages are ordered by `id` so records are not repeated or missed.
- The default page size is 500, up from 50.

## Types tell the truth

| | 1.x | 2.0 |
|---|---|---|
| `fields("name").execute()` | `Game[]` | `{ id: number; name: string }[]` |
| `cover`, not expanded | `Cover` | `number` |
| `game.rating` in `select()` | `number` | `number \| undefined` |
| `game.videos.name` in `select()` | `string` | `string[] \| undefined` |
| `fields("nmae")` | compiled | does not compile |

- Paths held in a plain `string[]` cannot be checked, so they still give the whole model. Add `as const` to the list for exact types.
- For a field that IGDB added after this release, pass the path as a `string`: `fields("new_field" as string)`.
- `client.endpoint("games")` is typed as `Game`. An endpoint type argument, as in `client.endpoint<MyModel>("games")`, still works.
- Models come from IGDB's published schema. Fields IGDB does not have are gone, such as `url` on `Language`, as are `NamedEntity` and `ImageEntity`.

## Errors

Every wrapper in this family now shares the same error classes, exported from this package.

| 1.x | 2.0 |
|---|---|
| `IGDBError` | `isApiCoreError(error)` |
| `IGDBAuthError` | `AuthError` |
| `IGDBRateLimitError` | `RateLimitError` |
| `IGDBNotFoundError` | `NotFoundError` |
| `IGDBValidationError` for a query IGDB rejected | `ApiError` with `status` 400 |
| `IGDBValidationError` for a bad argument | `ValidationError` |
| `IGDBError` for a timeout | `TimeoutError` |
| `IGDBError` for any other response | `ApiError` with its `status` |

A network failure is no longer wrapped: you get the error `fetch` threw. `NotFoundError` has no `endpoint`; its message names the endpoint. See [Error Handling](./error-handling.md).

## Queries

- `whereRaw()` and the `raw` helper put brackets around the expression, so an `|` inside no longer swallows other conditions.
- `in([])` matches nothing and sends no request. `notIn([])`, `containsAll([])` and `excludesAll([])` match everything. `exact([])` means the field is empty.
- `limit()` and `offset()` reject fractions and `NaN`. Comparisons reject `undefined`, `NaN` and invalid dates.
- Comparisons with a date field accept a `Date`.

## Methods

| 1.x | 2.0 |
|---|---|
| `query.firstOrThrow("games")` | `query.firstOrThrow()` |
| `client.games.firstOrThrow("fields name;")` | `client.games.query().fields("name").firstOrThrow()` |
| `multiQuery(builder)` gave `[{ name, result }]` | gives an object: `results["Top Games"]` |

`multiQuery()` with a raw string still gives IGDB's own list. Two queries in one builder can no longer share a name.

## Client settings

- The default limiter allows bursts of 4 requests instead of spacing them 250 ms apart. Clients with the same `clientId` share it, unless you pass `rateLimit`. Remove `rateLimit: { minTimeMs: 0 }` if you set it for this reason.
- A custom `transport` now also carries the Twitch token request.
- The client secret is sent in the request body, not the URL. Update any mock that reads it from the URL.
- Plugins follow the [api-core 2.0 rules](https://github.com/Api-Wrappers/api-core/blob/main/docs/guides/migrating-to-v2.md).
