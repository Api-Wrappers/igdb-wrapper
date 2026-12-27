import { NotFoundError, ValidationError } from "@api-wrappers/api-core";
import type { IGDBRequestOptions } from "../client/config";
import type { HttpClient } from "../http/HttpClient";
import { emptyAST, type QueryAST } from "../query/ast";
import { quoteString } from "../query/operators";
import {
	MAX_LIMIT,
	QueryBuilder,
	type QuerySource,
} from "../query/QueryBuilder";
import type { IGDBEntity } from "../types/models";
import type {
	CheckFields,
	FieldPath,
	SelectedFields,
} from "../types/result.types";
import type { MetaField } from "./modelMap";
import { IGDB_SEARCHABLE_ENDPOINTS } from "./registry";

const SEARCHABLE_ENDPOINTS = new Set<string>(IGDB_SEARCHABLE_ENDPOINTS);
const DEFAULT_LIMIT = 50;

export interface IGDBFindOptions<
	TModel,
	TFields extends ReadonlyArray<FieldPath<TModel>>,
> extends IGDBRequestOptions {
	/** Field paths to fetch. Defaults to `["*"]`. */
	fields?: TFields & CheckFields<TModel, TFields>;
}

export class IGDBEndpoint<TModel extends IGDBEntity = IGDBEntity> {
	readonly #http: HttpClient;
	readonly #source: QuerySource;

	constructor(http: HttpClient, path: string) {
		this.#http = http;
		this.#source = http.source(path);
	}

	get path(): string {
		return this.#source.path;
	}

	query(): QueryBuilder<TModel> {
		return new QueryBuilder(this.#source);
	}

	/** Starts a query that returns 50 records unless `limit()` is set. */
	findMany(): QueryBuilder<TModel> {
		return new QueryBuilder(this.#source, {
			...emptyAST(),
			defaultLimit: DEFAULT_LIMIT,
		});
	}

	/** Throws `NotFoundError` when there is no such record. */
	findById<const TFields extends ReadonlyArray<FieldPath<TModel>> = ["*"]>(
		id: number,
		options?: IGDBFindOptions<TModel, TFields>,
	): Promise<SelectedFields<TModel, TFields>> {
		if (!Number.isInteger(id)) {
			throw new ValidationError(`An IGDB id is a whole number, got ${id}`);
		}
		return this.#findOne(`id = ${id}`, options);
	}

	/** Throws `NotFoundError` when there is no such record. */
	findBySlug<const TFields extends ReadonlyArray<FieldPath<TModel>> = ["*"]>(
		slug: "slug" extends keyof TModel ? string : never,
		options?: IGDBFindOptions<TModel, TFields>,
	): Promise<SelectedFields<TModel, TFields>> {
		return this.#findOne(`slug = ${quoteString(slug)}`, options);
	}

	/**
	 * Fetches any number of records, 500 to a request. They come back in the
	 * order of `ids`; ids IGDB does not know are left out.
	 */
	async findByIds<
		const TFields extends ReadonlyArray<FieldPath<TModel>> = ["*"],
	>(
		ids: ReadonlyArray<number>,
		options: IGDBFindOptions<TModel, TFields> = {},
	): Promise<Array<SelectedFields<TModel, TFields>>> {
		const { fields = ["*"], ...requestOptions } = options;
		const unique = [...new Set(ids)];
		const batches: Array<Promise<Array<IGDBEntity>>> = [];
		for (let start = 0; start < unique.length; start += MAX_LIMIT) {
			batches.push(
				new QueryBuilder<IGDBEntity, IGDBEntity>(this.#source, {
					...emptyAST(),
					fields: [...fields],
				})
					.where((record) =>
						record.id.in(unique.slice(start, start + MAX_LIMIT)),
					)
					.limit(MAX_LIMIT)
					.execute(requestOptions),
			);
		}
		const byId = new Map(
			(await Promise.all(batches)).flat().map((record) => [record.id, record]),
		);
		return unique.flatMap((id) => byId.get(id) ?? []) as Array<
			SelectedFields<TModel, TFields>
		>;
	}

	/** Searches by name. Returns 50 records unless `limit()` is set. */
	search(term: string): QueryBuilder<TModel> {
		if (!SEARCHABLE_ENDPOINTS.has(this.path)) {
			throw new ValidationError(
				`search is not supported on the IGDB /${this.path} endpoint`,
			);
		}
		return this.findMany().search(term);
	}

	/** Sends a raw APICalypse body. */
	request<TShape = TModel>(
		query: string,
		options?: IGDBRequestOptions,
	): Promise<Array<TShape>> {
		return this.#http.query<Array<TShape>>(this.path, query, options);
	}

	count(query = "", options?: IGDBRequestOptions): Promise<number> {
		return this.#http.count(this.path, query, options);
	}

	/** The fields IGDB offers on this endpoint. */
	meta(options?: IGDBRequestOptions): Promise<Array<MetaField>> {
		return this.#http.request(`${this.path}/meta`, { ...options });
	}

	requestProtobuf(
		query: string,
		options?: IGDBRequestOptions,
	): Promise<ArrayBuffer> {
		return this.#http.queryProtobuf(this.path, query, options);
	}

	async #findOne<TFields extends ReadonlyArray<FieldPath<TModel>>>(
		condition: string,
		options: IGDBFindOptions<TModel, TFields> = {},
	): Promise<SelectedFields<TModel, TFields>> {
		const { fields = ["*"], ...requestOptions } = options;
		const ast: QueryAST = {
			...emptyAST(),
			fields: [...fields],
			where: [{ raw: condition }],
			limit: 1,
		};
		const [record] = await new QueryBuilder<
			TModel,
			SelectedFields<TModel, TFields>
		>(this.#source, ast).execute(requestOptions);
		if (record === undefined) {
			throw new NotFoundError(`No /${this.path} record with ${condition}`);
		}
		return record;
	}
}
