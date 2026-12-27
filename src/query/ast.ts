import type { Condition } from "../types/query.types";

export interface SortClause {
	field: string;
	direction: "asc" | "desc";
}

export interface QueryAST {
	fields: Array<string>;
	exclude: Array<string>;
	where: Array<Condition>;
	sort?: SortClause;
	limit?: number;
	/** Page size used when no `limit` is set. Does not cap `paginate()`. */
	defaultLimit?: number;
	offset?: number;
	search?: string;
	rawClauses: Array<string>;
}

export function emptyAST(): QueryAST {
	return { exclude: [], fields: [], rawClauses: [], where: [] };
}

/** True when a condition such as `in([])` rules out every record. */
export function matchesNothing(ast: QueryAST): boolean {
	return ast.where.some(({ constant }) => constant === false);
}
