# Endpoints

Every endpoint in the IGDB v4 docs is a property of the client:

```ts
await client.games.query().limit(10).execute();
await client.platforms.findById(48);
await client.platforms.search("PlayStation").execute();
```

| Method | |
|---|---|
| `query()` | Starts a [query](./querying.md) |
| `findMany()` | Starts a query that returns 50 records by default |
| `search(term)` | Starts a search, on the endpoints marked below |
| `findById(id)`, `findBySlug(slug)` | One record, or throws `NotFoundError` |
| `findByIds(ids)` | Any number of records |
| `count(query?)` | Counts records |
| `request(query)` | Sends a raw APICalypse body |
| `requestProtobuf(query)` | The same, as Protocol Buffers bytes |
| `meta()` | Lists the endpoint's fields |

## By path

`client.endpoint(path)` gives the same methods. It is typed for the paths below. For any other path, pass your own model or leave it open:

```ts
import type { IGDBEntity } from "@api-wrappers/igdb-wrapper";

interface Festival extends IGDBEntity {
  name?: string;
}

const games = client.endpoint("games");
const festivals = client.endpoint<Festival>("festivals");
```

`client.request()`, `client.count()`, `client.meta()` and `client.requestProtobuf()` take the path as their first argument.

## All endpoints

| Client property | IGDB path | Search |
|---|---|---|
| `ageRatings` | `age_ratings` |  |
| `ageRatingCategories` | `age_rating_categories` |  |
| `ageRatingContentDescriptions` | `age_rating_content_descriptions` |  |
| `ageRatingContentDescriptionTypes` | `age_rating_content_description_types` |  |
| `ageRatingContentDescriptionsV2` | `age_rating_content_descriptions_v2` |  |
| `ageRatingOrganizations` | `age_rating_organizations` |  |
| `alternativeNames` | `alternative_names` |  |
| `artworks` | `artworks` |  |
| `artworkTypes` | `artwork_types` |  |
| `awardCategories` | `award_categories` |  |
| `awardCategoryIcons` | `award_category_icons` |  |
| `awardCategoryTypes` | `award_category_types` |  |
| `awardCategoryTypeIcons` | `award_category_type_icons` |  |
| `awardCeremonies` | `award_ceremonies` |  |
| `awardEntries` | `award_entries` |  |
| `awardSeries` | `award_series` |  |
| `characters` | `characters` | yes |
| `characterGenders` | `character_genders` |  |
| `characterMugShots` | `character_mug_shots` |  |
| `characterSpecies` | `character_species` |  |
| `collections` | `collections` | yes |
| `collectionMemberships` | `collection_memberships` |  |
| `collectionMembershipTypes` | `collection_membership_types` |  |
| `collectionRelations` | `collection_relations` |  |
| `collectionRelationTypes` | `collection_relation_types` |  |
| `collectionTypes` | `collection_types` |  |
| `companies` | `companies` |  |
| `companyLogos` | `company_logos` |  |
| `companySizes` | `company_sizes` |  |
| `companyStatuses` | `company_statuses` |  |
| `companyTypes` | `company_types` |  |
| `companyTypeHistories` | `company_type_histories` |  |
| `companyWebsites` | `company_websites` |  |
| `covers` | `covers` |  |
| `dateFormats` | `date_formats` |  |
| `entityTypes` | `entity_types` |  |
| `events` | `events` |  |
| `eventLogos` | `event_logos` |  |
| `eventNetworks` | `event_networks` |  |
| `executables` | `executables` |  |
| `externalGames` | `external_games` |  |
| `externalGameSources` | `external_game_sources` |  |
| `franchises` | `franchises` |  |
| `games` | `games` | yes |
| `gameEngines` | `game_engines` |  |
| `gameEngineLogos` | `game_engine_logos` |  |
| `gameLocalizations` | `game_localizations` |  |
| `gameModes` | `game_modes` |  |
| `gameReleaseFormats` | `game_release_formats` |  |
| `gameStatuses` | `game_statuses` |  |
| `gameTimeToBeats` | `game_time_to_beats` |  |
| `gameTypes` | `game_types` |  |
| `gameVersions` | `game_versions` |  |
| `gameVersionFeatures` | `game_version_features` |  |
| `gameVersionFeatureValues` | `game_version_feature_values` |  |
| `gameVideos` | `game_videos` |  |
| `genres` | `genres` |  |
| `imageTypes` | `image_types` |  |
| `involvedCompanies` | `involved_companies` |  |
| `keywords` | `keywords` |  |
| `languages` | `languages` |  |
| `languageSupports` | `language_supports` |  |
| `languageSupportTypes` | `language_support_types` |  |
| `logos` | `logos` |  |
| `multiplayerModes` | `multiplayer_modes` |  |
| `networkTypes` | `network_types` |  |
| `platforms` | `platforms` | yes |
| `platformFamilies` | `platform_families` |  |
| `platformLogos` | `platform_logos` |  |
| `platformTypes` | `platform_types` |  |
| `platformVersions` | `platform_versions` |  |
| `platformVersionCompanies` | `platform_version_companies` |  |
| `platformVersionReleaseDates` | `platform_version_release_dates` |  |
| `platformWebsites` | `platform_websites` |  |
| `playerPerspectives` | `player_perspectives` |  |
| `popularityPrimitives` | `popularity_primitives` |  |
| `popularityTypes` | `popularity_types` |  |
| `regions` | `regions` |  |
| `releaseDates` | `release_dates` |  |
| `releaseDateRegions` | `release_date_regions` |  |
| `releaseDateStatuses` | `release_date_statuses` |  |
| `reports` | `reports` |  |
| `reportTypes` | `report_types` |  |
| `screenshots` | `screenshots` |  |
| `search` | `search` | yes |
| `themes` | `themes` | yes |
| `websites` | `websites` |  |
| `websiteTypes` | `website_types` |  |

`IGDB_ENDPOINTS`, `IGDB_ENDPOINT_METADATA` and `IGDB_SEARCHABLE_ENDPOINTS` export this list.

## Webhooks

```ts
const webhook = await client.createWebhook("games", {
  method: "create",
  secret: process.env.IGDB_WEBHOOK_SECRET!,
  url: "https://example.com/igdb",
});

await client.testWebhook("games", webhook.id, 1942);
await client.listWebhooks();
await client.deleteWebhook(webhook.id);
```

IGDB sends your secret back in the `X-Secret` header. Check it with `verifyWebhookSecret()`, as in [Examples](./examples.md#webhooks).
