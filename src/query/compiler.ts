import type { QueryAST } from "./ast";
import { quoteString } from "./operators";

export function compileAST(ast: QueryAST): string {
	const parts: Array<string> = [];

	const fields = ast.fields.length > 0 ? ast.fields : ["*"];
	parts.push(`fields ${fields.join(",")};`);

	if (ast.exclude.length > 0) {
		parts.push(`exclude ${ast.exclude.join(",")};`);
	}

	if (ast.search) {
		parts.push(`search ${quoteString(ast.search)};`);
	}

	const conditions = ast.where.filter(({ constant }) => constant !== true);
	if (conditions.length > 0) {
		parts.push(`where ${conditions.map(({ raw }) => raw).join(" & ")};`);
	}

	if (ast.sort) {
		parts.push(`sort ${ast.sort.field} ${ast.sort.direction};`);
	}

	const limit = ast.limit ?? ast.defaultLimit;
	if (limit !== undefined) {
		parts.push(`limit ${limit};`);
	}

	if (ast.offset !== undefined) {
		parts.push(`offset ${ast.offset};`);
	}

	for (const clause of ast.rawClauses) {
		parts.push(normalizeRawClause(clause));
	}

	return parts.join("\n");
}

function normalizeRawClause(clause: string): string {
	const trimmed = clause.trim();
	return trimmed.endsWith(";") ? trimmed : `${trimmed};`;
}
