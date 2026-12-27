import { ValidationError } from "@api-wrappers/api-core";
import type { IGDBEndpoint } from "../endpoints/Endpoint";
import type { IGDBAnyEntity, IGDBPathModel } from "../endpoints/modelMap";
import type { IGDBEndpointPath } from "../endpoints/registry";
import type { IGDBEntity } from "../types/models";
import { trimSlashes } from "../utils/trimSlashes";
import { QueryBuilder } from "./QueryBuilder";

const MAX_QUERIES = 10;

type BuildQuery<TModel, TShape> = (
	query: QueryBuilder<TModel>,
) => QueryBuilder<TModel, TShape>;

/** What a block needs from any query, whatever its model. */
type AnyBuildQuery = (query: never) => {
	raw(): string;
	readRecords(records: ReadonlyArray<unknown>): Array<unknown>;
};

type Named<TName extends string, T> = { readonly [K in TName]: T };

/** One entry of IGDB's own multi-query response. */
export interface MultiQueryResult<T = IGDBAnyEntity> {
	name: string;
	result?: Array<T>;
	count?: number;
}

export interface MultiQueryBlock {
	endpoint: string;
	name: string;
	query: string;
	count: boolean;
}

export interface MultiQueryDebugInfo {
	blocks: Array<MultiQueryBlock>;
	query: string;
}

interface Block extends MultiQueryBlock {
	readRecords: (records: ReadonlyArray<unknown>) => Array<unknown>;
}

/**
 * Combines up to 10 queries into one request. Every method returns a new
 * builder, whose type collects the result of each named query.
 */
// biome-ignore lint/complexity/noBannedTypes: no named results yet
export class MultiQueryBuilder<TResults = {}> {
	readonly #blocks: ReadonlyArray<Block>;

	constructor(blocks: ReadonlyArray<Block> = []) {
		this.#blocks = blocks;
	}

	query<TModel extends IGDBEntity, const TName extends string, TShape>(
		endpoint: IGDBEndpoint<TModel>,
		name: TName,
		build: BuildQuery<TModel, TShape>,
	): MultiQueryBuilder<TResults & Named<TName, Array<TShape>>>;
	query<
		const TPath extends IGDBEndpointPath,
		const TName extends string,
		TShape,
	>(
		endpoint: TPath,
		name: TName,
		build: BuildQuery<IGDBPathModel<TPath>, TShape>,
	): MultiQueryBuilder<TResults & Named<TName, Array<TShape>>>;
	query<const TName extends string, TShape>(
		endpoint: string,
		name: TName,
		build: BuildQuery<IGDBAnyEntity, TShape>,
	): MultiQueryBuilder<TResults & Named<TName, Array<TShape>>>;
	query(
		endpoint: { readonly path: string } | string,
		name: string,
		build: AnyBuildQuery,
	): MultiQueryBuilder<unknown> {
		return this.#add(endpointPath(endpoint), name, build, false);
	}

	count<TModel extends IGDBEntity, const TName extends string>(
		endpoint: IGDBEndpoint<TModel>,
		name: TName,
		build?: BuildQuery<TModel, unknown>,
	): MultiQueryBuilder<TResults & Named<TName, number>>;
	count<const TPath extends IGDBEndpointPath, const TName extends string>(
		endpoint: TPath,
		name: TName,
		build?: BuildQuery<IGDBPathModel<TPath>, unknown>,
	): MultiQueryBuilder<TResults & Named<TName, number>>;
	count<const TName extends string>(
		endpoint: string,
		name: TName,
		build?: BuildQuery<IGDBAnyEntity, unknown>,
	): MultiQueryBuilder<TResults & Named<TName, number>>;
	count(
		endpoint: { readonly path: string } | string,
		name: string,
		build: AnyBuildQuery = (query) => query,
	): MultiQueryBuilder<unknown> {
		return this.#add(`${endpointPath(endpoint)}/count`, name, build, true);
	}

	/** The compiled multi-query body. */
	raw(): string {
		return this.#blocks
			.map(
				({ endpoint, name, query }) =>
					`query ${endpoint} ${JSON.stringify(name)} {\n${query}\n};`,
			)
			.join("\n");
	}

	/** Turns IGDB's response into an object keyed by query name. */
	readResults(response: ReadonlyArray<MultiQueryResult<unknown>>): TResults {
		const byName = new Map(response.map((entry) => [entry.name, entry]));
		return Object.fromEntries(
			this.#blocks.map(({ name, count, readRecords }) => {
				const entry = byName.get(name);
				return [
					name,
					count ? (entry?.count ?? 0) : readRecords(entry?.result ?? []),
				];
			}),
		) as TResults;
	}

	inspect(): MultiQueryDebugInfo {
		return {
			blocks: this.#blocks.map(({ readRecords: _, ...block }) => block),
			query: this.raw(),
		};
	}

	toJSON(): MultiQueryDebugInfo {
		return this.inspect();
	}

	#add(
		endpoint: string,
		name: string,
		build: AnyBuildQuery,
		count: boolean,
	): MultiQueryBuilder<unknown> {
		if (this.#blocks.length >= MAX_QUERIES) {
			throw new ValidationError(
				`A multi-query holds at most ${MAX_QUERIES} queries`,
			);
		}
		if (!name.trim())
			throw new ValidationError("A multi-query name is required");
		if (this.#blocks.some((block) => block.name === name)) {
			throw new ValidationError(`Two multi-queries are named "${name}"`);
		}

		const refuse = async () => {
			throw new ValidationError(
				"Queries inside a multi-query cannot run on their own",
			);
		};
		const query = build(
			new QueryBuilder({
				path: endpoint,
				execute: refuse,
				count: refuse,
			}) as never,
		);
		return new MultiQueryBuilder([
			...this.#blocks,
			{
				count,
				endpoint,
				name,
				query: query.raw(),
				readRecords: (records) => query.readRecords(records),
			},
		]);
	}
}

function endpointPath(endpoint: { readonly path: string } | string): string {
	return typeof endpoint === "string" ? trimSlashes(endpoint) : endpoint.path;
}
