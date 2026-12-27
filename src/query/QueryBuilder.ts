import {
	NotFoundError,
	type Paginator,
	paginate,
	ValidationError,
} from "@api-wrappers/api-core";
import type { IGDBRequestOptions } from "../client/config";
import type {
	Condition,
	SelectProxy,
	SelectResult,
	SelectShape,
	WhereProxy,
} from "../types/query.types";
import type {
	AllFields,
	CheckFields,
	FieldPath,
	SelectedFields,
} from "../types/result.types";
import {
	emptyAST,
	matchesNothing,
	type QueryAST,
	type SortClause,
} from "./ast";
import { compileAST } from "./compiler";
import {
	compileSelection,
	createSelectProxy,
	createWhereProxy,
	extractSortPath,
} from "./fieldProxy";
import type { WhereHelpers } from "./helpers";
import { whereHelpers } from "./helpers";
import { rawCondition } from "./operators";

export const MAX_LIMIT = 500;

/** Where a query is sent. */
export interface QuerySource {
	readonly path: string;
	execute(query: string, options?: IGDBRequestOptions): Promise<Array<unknown>>;
	count(query: string, options?: IGDBRequestOptions): Promise<number>;
}

export interface QueryDebugInfo {
	ast: QueryAST;
	query: string;
}

export interface IGDBPaginateOptions extends IGDBRequestOptions {
	/** Records per request, up to 500. Defaults to `500`. */
	pageSize?: number;
}

/** An APICalypse query. Every method returns a new builder. */
export class QueryBuilder<TModel, TShape = AllFields<TModel>> {
	readonly #source: QuerySource;
	readonly #ast: QueryAST;
	readonly #read: ((record: unknown) => unknown) | undefined;

	constructor(
		source: QuerySource,
		ast: QueryAST = emptyAST(),
		read?: (record: unknown) => unknown,
	) {
		this.#source = source;
		this.#ast = ast;
		this.#read = read;
	}

	#clone(patch: Partial<QueryAST>): QueryBuilder<TModel, TShape> {
		return new QueryBuilder(
			this.#source,
			{ ...this.#ast, ...patch },
			this.#read,
		);
	}

	/** Fetches the selected fields and returns records in exactly this shape. */
	select<const TSelected extends SelectShape>(
		selector: (record: SelectProxy<TModel>) => TSelected,
	): QueryBuilder<TModel, SelectResult<TSelected>> {
		const { fields, read } = compileSelection(
			selector(createSelectProxy<TModel>()),
		);
		return new QueryBuilder(
			this.#source,
			{ ...this.#ast, fields: normalizeFields(fields) },
			read,
		);
	}

	/**
	 * Fetches these IGDB field paths, such as `"cover.image_id"`. The result type
	 * follows the paths when they are literals.
	 */
	fields<const TFields extends ReadonlyArray<FieldPath<TModel>>>(
		...fields: TFields & CheckFields<TModel, TFields>
	): QueryBuilder<TModel, SelectedFields<TModel, TFields>> {
		return new QueryBuilder(this.#source, {
			...this.#ast,
			fields: normalizeFields(fields),
		});
	}

	exclude(...fields: Array<FieldPath<TModel>>): QueryBuilder<TModel, TShape> {
		return this.#clone({
			exclude: [...this.#ast.exclude, ...normalizeFields(fields)],
		});
	}

	where(
		builder: (
			record: WhereProxy<TModel>,
			helpers: WhereHelpers,
		) => Condition | Array<Condition>,
	): QueryBuilder<TModel, TShape> {
		return this.#clone({
			where: this.#ast.where.concat(
				builder(createWhereProxy<TModel>(), whereHelpers),
			),
		});
	}

	whereRaw(condition: string): QueryBuilder<TModel, TShape> {
		return this.#clone({
			where: [...this.#ast.where, rawCondition(condition)],
		});
	}

	sort(
		selector: (record: SelectProxy<TModel>) => unknown,
		direction: SortClause["direction"] = "asc",
	): QueryBuilder<TModel, TShape> {
		const field = extractSortPath(selector(createSelectProxy<TModel>()));
		return this.#clone({ sort: { field, direction } });
	}

	/** Caps the number of records, for `paginate()` as well. */
	limit(n: number): QueryBuilder<TModel, TShape> {
		assertInteger("limit()", n, 1, MAX_LIMIT);
		return this.#clone({ limit: n });
	}

	offset(n: number): QueryBuilder<TModel, TShape> {
		assertInteger("offset()", n, 0);
		return this.#clone({ offset: n });
	}

	/** Orders by relevance. IGDB rejects a search combined with `sort()`. */
	search(term: string): QueryBuilder<TModel, TShape> {
		return this.#clone({ search: term });
	}

	/** Appends a raw APICalypse clause. */
	apicalypse(clause: string): QueryBuilder<TModel, TShape> {
		return this.#clone({
			rawClauses: [...this.#ast.rawClauses, clause],
		});
	}

	/** The compiled APICalypse body. */
	raw(): string {
		return compileAST(this.#ast);
	}

	inspect(): QueryDebugInfo {
		return { ast: structuredClone(this.#ast), query: this.raw() };
	}

	toJSON(): QueryDebugInfo {
		return this.inspect();
	}

	debug(): this {
		console.log("[igdb-wrapper] Query:", this.inspect());
		return this;
	}

	explain(): this {
		console.log(`[igdb-wrapper] Compiled query:\n${this.raw()}`);
		return this;
	}

	/** Turns raw IGDB records into this query's shape. */
	readRecords(records: ReadonlyArray<unknown>): Array<TShape> {
		return (this.#read ? records.map(this.#read) : records) as Array<TShape>;
	}

	/** True when a condition such as `in([])` rules out every record. */
	matchesNothing(): boolean {
		return matchesNothing(this.#ast);
	}

	async execute(options?: IGDBRequestOptions): Promise<Array<TShape>> {
		if (this.matchesNothing()) return [];
		return this.readRecords(await this.#source.execute(this.raw(), options));
	}

	/** The first record, or `null` when there is none. */
	async first(options?: IGDBRequestOptions): Promise<TShape | null> {
		const [record] = await this.limit(1).execute(options);
		return record ?? null;
	}

	/** The first record. Throws `NotFoundError` when there is none. */
	async firstOrThrow(options?: IGDBRequestOptions): Promise<TShape> {
		const record = await this.first(options);
		if (record === null) {
			throw new NotFoundError(`No /${this.#source.path} record matches`);
		}
		return record;
	}

	/** Whether any record matches. */
	async exists(options?: IGDBRequestOptions): Promise<boolean> {
		return (await this.#clone({ fields: ["id"] }).first(options)) !== null;
	}

	/** Counts the records matching the `where` and `search` filters. */
	async count(options?: IGDBRequestOptions): Promise<number> {
		if (this.matchesNothing()) return 0;
		return this.#source.count(
			compileAST({
				...emptyAST(),
				where: this.#ast.where,
				search: this.#ast.search,
			}),
			options,
		);
	}

	/**
	 * Iterates over every matching record, fetching pages as they are needed.
	 * Sorts by `id` when no order is set, so records are not repeated or missed.
	 */
	paginate(
		options: IGDBPaginateOptions = {},
	): Paginator<Array<TShape>, TShape> {
		const { pageSize = MAX_LIMIT, ...requestOptions } = options;
		assertInteger("paginate() pageSize", pageSize, 1, MAX_LIMIT);

		const start = this.#ast.offset ?? 0;
		const maxItems = this.#ast.limit;
		const hasOrder =
			this.#ast.sort !== undefined ||
			this.#ast.search !== undefined ||
			this.#ast.rawClauses.some((clause) => /^\s*(sort|search)\b/.test(clause));
		const query = hasOrder
			? this
			: this.#clone({ sort: { field: "id", direction: "asc" } });
		const sizeAt = (offset: number) =>
			maxItems === undefined
				? pageSize
				: Math.min(pageSize, start + maxItems - offset);

		return paginate({
			start,
			maxItems,
			fetchPage: (offset) =>
				query.limit(sizeAt(offset)).offset(offset).execute(requestOptions),
			getItems: (page) => page,
			getNext: (page, offset) =>
				page.length < sizeAt(offset) ? undefined : offset + page.length,
		});
	}
}

function normalizeFields(fields: ReadonlyArray<string>): Array<string> {
	const normalized = fields
		.flatMap((field) => field.split(","))
		.map((field) => field.trim())
		.filter(Boolean);
	if (normalized.length === 0) {
		throw new ValidationError("At least one field is required");
	}
	return [...new Set(normalized)];
}

function assertInteger(
	name: string,
	value: number,
	min: number,
	max = Number.MAX_SAFE_INTEGER,
): void {
	if (Number.isInteger(value) && value >= min && value <= max) return;
	const range =
		max === Number.MAX_SAFE_INTEGER
			? `of at least ${min}`
			: `from ${min} to ${max}`;
	throw new ValidationError(
		`${name} must be a whole number ${range}, got ${value}`,
	);
}
