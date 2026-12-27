import type * as Models from "../types/models";
import type { IGDBEndpointPath, IGDBEndpointPathMap } from "./registry";

/** The model behind each endpoint property of the client. */
export interface IGDBEndpointModelMap {
	ageRatingCategories: Models.AgeRatingCategory;
	ageRatingContentDescriptions: Models.AgeRatingContentDescription;
	ageRatingContentDescriptionsV2: Models.AgeRatingContentDescriptionV2;
	ageRatingContentDescriptionTypes: Models.AgeRatingContentDescriptionType;
	ageRatingOrganizations: Models.AgeRatingOrganization;
	ageRatings: Models.AgeRating;
	alternativeNames: Models.AlternativeName;
	artworks: Models.Artwork;
	artworkTypes: Models.ArtworkType;
	awardCategories: Models.AwardCategory;
	awardCategoryIcons: Models.AwardCategoryIcon;
	awardCategoryTypeIcons: Models.AwardCategoryTypeIcon;
	awardCategoryTypes: Models.AwardCategoryType;
	awardCeremonies: Models.AwardCeremony;
	awardEntries: Models.AwardEntry;
	awardSeries: Models.AwardSeries;
	characterGenders: Models.CharacterGender;
	characterMugShots: Models.CharacterMugShot;
	characters: Models.Character;
	characterSpecies: Models.CharacterSpecie;
	collectionMemberships: Models.CollectionMembership;
	collectionMembershipTypes: Models.CollectionMembershipType;
	collectionRelations: Models.CollectionRelation;
	collectionRelationTypes: Models.CollectionRelationType;
	collections: Models.Collection;
	collectionTypes: Models.CollectionType;
	companies: Models.Company;
	companyLogos: Models.CompanyLogo;
	companySizes: Models.CompanySize;
	companyStatuses: Models.CompanyStatus;
	companyTypeHistories: Models.CompanyTypeHistory;
	companyTypes: Models.CompanyType;
	companyWebsites: Models.CompanyWebsite;
	covers: Models.Cover;
	dateFormats: Models.DateFormat;
	entityTypes: Models.EntityType;
	eventLogos: Models.EventLogo;
	eventNetworks: Models.EventNetwork;
	events: Models.Event;
	executables: Models.Executable;
	externalGames: Models.ExternalGame;
	externalGameSources: Models.ExternalGameSource;
	franchises: Models.Franchise;
	gameEngineLogos: Models.GameEngineLogo;
	gameEngines: Models.GameEngine;
	gameLocalizations: Models.GameLocalization;
	gameModes: Models.GameMode;
	gameReleaseFormats: Models.GameReleaseFormat;
	games: Models.Game;
	gameStatuses: Models.GameStatus;
	gameTimeToBeats: Models.GameTimeToBeat;
	gameTypes: Models.GameType;
	gameVersionFeatures: Models.GameVersionFeature;
	gameVersionFeatureValues: Models.GameVersionFeatureValue;
	gameVersions: Models.GameVersion;
	gameVideos: Models.GameVideo;
	genres: Models.Genre;
	imageTypes: Models.ImageType;
	involvedCompanies: Models.InvolvedCompany;
	keywords: Models.Keyword;
	languages: Models.Language;
	languageSupports: Models.LanguageSupport;
	languageSupportTypes: Models.LanguageSupportType;
	logos: Models.Logo;
	multiplayerModes: Models.MultiplayerMode;
	networkTypes: Models.NetworkType;
	platformFamilies: Models.PlatformFamily;
	platformLogos: Models.PlatformLogo;
	platforms: Models.Platform;
	platformTypes: Models.PlatformType;
	platformVersionCompanies: Models.PlatformVersionCompany;
	platformVersionReleaseDates: Models.PlatformVersionReleaseDate;
	platformVersions: Models.PlatformVersion;
	platformWebsites: Models.PlatformWebsite;
	playerPerspectives: Models.PlayerPerspective;
	popularityPrimitives: Models.PopularityPrimitive;
	popularityTypes: Models.PopularityType;
	regions: Models.Region;
	releaseDateRegions: Models.ReleaseDateRegion;
	releaseDates: Models.ReleaseDate;
	releaseDateStatuses: Models.ReleaseDateStatus;
	reports: Models.Report;
	reportTypes: Models.ReportType;
	screenshots: Models.Screenshot;
	search: Models.Search;
	themes: Models.Theme;
	websites: Models.Website;
	websiteTypes: Models.WebsiteType;
}

/** The model behind an endpoint path such as `"release_dates"`. */
export type IGDBPathModel<TPath extends IGDBEndpointPath> = {
	[K in keyof IGDBEndpointModelMap]: IGDBEndpointPathMap[K] extends TPath
		? IGDBEndpointModelMap[K]
		: never;
}[keyof IGDBEndpointModelMap];

/** A record from an endpoint without a model. */
export type IGDBAnyEntity = Models.IGDBEntity & Record<string, unknown>;

export interface MetaField {
	name: string;
	type: string;
}
