# Querying

Every endpoint has a `.query()` that returns a `QueryBuilder`. Each method returns a new builder, so a base query can be reused:

```ts
const base = client.games.query().where((game) => game.rating.gte(80));

const recent = base.sort((game) => game.first_release_date, "desc").limit(10);
const popular = base.sort((game) => game.rating_count, "desc").limit(10);
```

| Use this | When |
|---|---|
| `.select()` | You want your own shape, with renamed or nested fields |
| `.fields()` | You want IGDB's shape |
| `.whereRaw()` | One filter is easier to write in APICalypse |
| `.apicalypse()` | You need a clause the builder does not have |
| `endpoint.request()` | You already have a whole APICalypse body |

## fields()

Give IGDB field paths and get records in IGDB's shape. The result type follows the paths, and a misspelled path does not compile.

```ts
const games = await client.games
  .query()
  .fields("name", "cover.image_id", "genres.name", "parent_game")
  .limit(10)
  .execute();

for (const game of games) {
  game.name; // string
  game.cover?.image_id; // string | undefined
  game.genres?.map((genre) => genre.name); // string[] | undefined
  game.parent_game; // number | undefined: a relation is an id until expanded
}
```

IGDB always adds `id`, and leaves out fields it has no value for. Without `fields()` or `select()` you get every field, with relations as ids. `"cover.*"` expands every field of a relation, and `exclude()` drops fields from `*`.

Keep shared field lists exact with `as const`:

```ts
const CARD_FIELDS = ["name", "slug", "cover.image_id"] as const;

const cards = await client.games.query().fields(...CARD_FIELDS).execute();
```

A plain `string[]` also works, but gives the whole model as its type.

## select()

Write the shape you want. Records come back in exactly that shape.

```ts
const games = await client.games
  .query()
  .select((game) => ({
    id: game.id,
    title: game.name,
    art: game.cover.image_id,
    genres: game.genres.name,
    dates: { first: game.first_release_date },
  }))
  .execute();
// { id: number; title: string; art?: string; genres?: string[]; dates: { first?: number } }[]
```

- `game.genres.name` reads through a list, so it is a list of names.
- `game.cover` is the cover's id. `game.cover.$all` is the whole cover.
- `.select()` on a relation picks a shape from it, or from each record in a list:

```ts
const query = client.games.query().select((game) => ({
  title: game.name,
  videos: game.videos.select((video) => ({
    label: video.name,
    youtubeId: video.video_id,
  })),
}));
```

## where()

```ts
const query = client.games
  .query()
  .where((game) => game.first_release_date.gte(new Date("2024-01-01")))
  .where((game) => [
    game.platforms.in([6, 48]),
    game.genres.slug.eq("shooter"),
    game.involved_companies.developer.eq(true),
  ]);
```

Conditions are joined with AND. A `Date` is sent as Unix seconds.

| Method | APICalypse |
|---|---|
| `.eq(value)`, `.not(value)` | `= value`, `!= value` |
| `.gt()`, `.gte()`, `.lt()`, `.lte()` | `>`, `>=`, `<`, `<=` |
| `.in(values)`, `.notIn(values)` | `= (a,b)`, `!= (a,b)` |
| `.containsAll(values)`, `.excludesAll(values)` | `= [a,b]`, `!= [a,b]` |
| `.contains(value)` | `= [a]` |
| `.exact(values)` | `= {a,b}` |
| `.isNull()`, `.notNull()` | `= null`, `!= null` |
| `.startsWith()`, `.endsWith()`, `.containsText()` | `= "a"*`, `= *"a"`, `= *"a"*` |

Text methods take `{ caseSensitive: false }`.

An empty list is safe: `.in([])` matches nothing and sends no request, `.notIn([])` matches everything.

### OR, grouping and raw conditions

```ts
const query = client.games
  .query()
  .where((game, { or, and, raw }) =>
    or(
      and(game.rating.gte(90), game.rating_count.gte(500)),
      game.aggregated_rating.gte(95),
      raw("themes = {42}"),
    ),
  )
  .whereRaw("platforms = 6 | platforms = 48");
```

Raw conditions get brackets, so they combine safely. They are not escaped: never build one from user input.

## sort(), limit() and offset()

```ts
const query = client.games
  .query()
  .sort((game) => game.rating, "desc")
  .limit(20) // 1 to 500; IGDB gives 10 when unset
  .offset(40);
```

## search()

```ts
const results = await client.games
  .search("zelda")
  .where((game) => game.version_parent.isNull())
  .execute();
```

Results come by relevance, and IGDB rejects a search that also has a `sort()`. `endpoint.search()` and `endpoint.findMany()` return 50 records unless you set a limit. Only some endpoints can be searched: see `IGDB_SEARCHABLE_ENDPOINTS`.

## Getting results

| Method | Gives |
|---|---|
| `.execute()` | The records |
| `.first()` | The first record, or `null` |
| `.firstOrThrow()` | The first record, or throws `NotFoundError` |
| `.exists()` | Whether anything matches |
| `.count()` | How many records match the `where` and `search` filters |
| `.paginate()` | Every matching record, fetched as needed |

Endpoints also have shortcuts for known records:

```ts
const game = await client.games.findById(1942, {
  fields: ["name", "cover.image_id"],
});
const zelda = await client.games.findBySlug("the-legend-of-zelda");
const library = await client.games.findByIds([1942, 1020, 119133]);
```

`findById()` and `findBySlug()` throw `NotFoundError`. `findByIds()` takes any number of ids, sends 500 to a request, keeps your order, and leaves out ids IGDB does not know.

## paginate()

```ts
const query = client.games.query().fields("name").where((game) => game.rating.gte(90));

for await (const game of query.paginate()) {
  console.log(game.name);
}

const firstThree = await query.limit(3).paginate().all();
for await (const page of query.paginate({ pageSize: 100 }).pages()) {
  console.log(page.length);
}
```

A `limit()` caps the total. Without a sort or search, records are ordered by `id`.

## Cancelling and time limits

Every method that sends a request takes options last:

```ts
const controller = new AbortController();

const games = await client.games
  .search("zelda")
  .execute({ signal: controller.signal, timeoutMs: 5_000 });
```

`timeoutMs` limits each attempt. `deadlineMs` limits the whole call, with queueing and retries.

## Multi-query

Up to 10 queries in one request, with typed results by name:

```ts
const query = client
  .multiQueryBuilder()
  .query("games", "topGames", (games) =>
    games
      .fields("name")
      .where((game) => game.rating_count.gte(500))
      .sort((game) => game.rating, "desc")
      .limit(5),
  )
  .count("platforms", "platformCount");

const results = await client.multiQuery(query);
results.topGames.map((game) => game.name);
results.platformCount.toFixed();
```

A raw multi-query body also works, and gives IGDB's own list of `{ name, result, count }`.

## Seeing the query

`raw()` returns the APICalypse body and sends nothing. `explain()` logs it and returns the builder, so it fits into a chain:

```ts
const query = client.games
  .query()
  .fields("name")
  .where((game) => game.rating.gte(90))
  .limit(5);

console.log(query.raw());
// fields name;
// where rating >= 90;
// limit 5;

const games = await query.explain().execute();
```

`inspect()` returns the body with its parts, and `debug()` logs that. Paste the output into [IGDB's API docs](https://api-docs.igdb.com/) examples when IGDB rejects a query.
