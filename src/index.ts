export type {
	ApiCoreError,
	ApiPlugin,
	CacheStore,
	Paginator,
	RateLimitPluginOptions,
	RetryConfig,
	Transport,
} from "@api-wrappers/api-core";
export {
	ApiError,
	AuthError,
	createCachePlugin,
	createLoggerPlugin,
	isApiCoreError,
	isApiError,
	isAuthError,
	isNotFoundError,
	isRateLimitError,
	isTimeoutError,
	isValidationError,
	NotFoundError,
	RateLimitError,
	TimeoutError,
	ValidationError,
} from "@api-wrappers/api-core";
export type { IGDBToken, IGDBTokenStore } from "./auth/AuthManager";
export type { IGDBClientConfig, IGDBRequestOptions } from "./client/config";
export type { IGDBClientEndpoints } from "./client/IGDBClient";
export { IGDBClient } from "./client/IGDBClient";
export type { IGDBFindOptions } from "./endpoints/Endpoint";
export { IGDBEndpoint } from "./endpoints/Endpoint";
export type {
	IGDBAnyEntity,
	IGDBEndpointModelMap,
	IGDBPathModel,
	MetaField,
} from "./endpoints/modelMap";
export type {
	IGDBEndpointKey,
	IGDBEndpointPath,
	IGDBSearchableEndpointPath,
} from "./endpoints/registry";
export {
	IGDB_ENDPOINT_METADATA,
	IGDB_ENDPOINTS,
	IGDB_SEARCHABLE_ENDPOINTS,
} from "./endpoints/registry";
export type { WhereHelpers } from "./query/helpers";
export type {
	MultiQueryBlock,
	MultiQueryDebugInfo,
	MultiQueryResult,
} from "./query/MultiQueryBuilder";
export { MultiQueryBuilder } from "./query/MultiQueryBuilder";
export type {
	IGDBPaginateOptions,
	QueryDebugInfo,
	QuerySource,
} from "./query/QueryBuilder";
export { QueryBuilder } from "./query/QueryBuilder";
export type * from "./types/models";
export type {
	Condition,
	ConditionBuilder,
	ConditionValue,
	FieldRef,
	SelectProxy,
	SelectResult,
	SelectShape,
	TextMatchOptions,
	WhereProxy,
} from "./types/query.types";
export type { AllFields, SelectedFields } from "./types/result.types";
export type {
	CreateWebhookOptions,
	Webhook,
	WebhookMethod,
} from "./types/webhook.types";
export type {
	IGDBImage,
	IGDBImageSize,
	IGDBImageUrlOptions,
} from "./utils/images";
export { buildImageUrl, IGDB_IMAGE_SIZES } from "./utils/images";
export type {
	IGDBExternalGameSource,
	IGDBWebsiteType,
} from "./utils/links";
export {
	getExternalGameId,
	getWebsiteUrl,
	IGDB_EXTERNAL_GAME_SOURCES,
	IGDB_WEBSITE_TYPES,
} from "./utils/links";
export type { IGDBRelease, IGDBReleaseDateFields } from "./utils/releaseDate";
export { getFirstRelease, readReleaseDate } from "./utils/releaseDate";
export type { IGDBTagType } from "./utils/tags";
export { createTagNumber, IGDB_TAG_TYPE_IDS } from "./utils/tags";
export { verifyWebhookSecret } from "./utils/webhooks";
