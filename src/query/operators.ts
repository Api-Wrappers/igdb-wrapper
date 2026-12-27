import { ValidationError } from "@api-wrappers/api-core";
import type {
	Condition,
	ConditionBuilder,
	TextMatchOptions,
} from "../types/query.types";

/** IGDB ids start at 1, so these hold for no record and for every record. */
export const MATCHES_NOTHING: Condition = { raw: "id = 0", constant: false };
export const MATCHES_EVERYTHING: Condition = { raw: "id > 0", constant: true };

export function quoteString(value: string): string {
	return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

/** Brackets keep an `|` in the expression from absorbing its neighbours. */
export function rawCondition(expression: string): Condition {
	const trimmed = expression.trim().replace(/;$/, "").trimEnd();
	if (!trimmed) throw new ValidationError("A raw condition cannot be empty");
	return { raw: `(${trimmed})` };
}

export function buildConditionBuilder(
	field: string,
): ConditionBuilder<string | number | boolean> {
	const format = (value: unknown): string => {
		if (typeof value === "string") return quoteString(value);
		if (value === null || typeof value === "boolean") return String(value);
		const number =
			value instanceof Date ? Math.floor(value.getTime() / 1000) : value;
		if (typeof number === "number" && Number.isFinite(number)) {
			return String(number);
		}
		throw new ValidationError(
			`Cannot compare ${field} with ${value instanceof Date ? "an invalid date" : String(value)}`,
		);
	};
	const compare = (operator: string, value: unknown): Condition => ({
		raw: `${field} ${operator} ${format(value)}`,
	});
	const compareList = (
		operator: string,
		values: ReadonlyArray<unknown>,
		brackets: string,
	): Condition => ({
		raw: `${field} ${operator} ${brackets[0]}${values.map(format).join(",")}${brackets[1]}`,
	});
	const match = (options: TextMatchOptions | undefined, pattern: string) => ({
		raw: `${field} ${options?.caseSensitive === false ? "~" : "="} ${pattern}`,
	});

	return {
		eq: (value) => compare("=", value),
		not: (value) => compare("!=", value),
		gt: (value) => compare(">", value),
		gte: (value) => compare(">=", value),
		lt: (value) => compare("<", value),
		lte: (value) => compare("<=", value),
		in: (values) =>
			values.length === 0 ? MATCHES_NOTHING : compareList("=", values, "()"),
		notIn: (values) =>
			values.length === 0
				? MATCHES_EVERYTHING
				: compareList("!=", values, "()"),
		contains: (value) => compareList("=", [value], "[]"),
		containsAll: (values) =>
			values.length === 0 ? MATCHES_EVERYTHING : compareList("=", values, "[]"),
		excludesAll: (values) =>
			values.length === 0
				? MATCHES_EVERYTHING
				: compareList("!=", values, "[]"),
		exact: (values) =>
			values.length === 0 ? compare("=", null) : compareList("=", values, "{}"),
		isNull: () => compare("=", null),
		notNull: () => compare("!=", null),
		startsWith: (value, options) => match(options, `${quoteString(value)}*`),
		endsWith: (value, options) => match(options, `*${quoteString(value)}`),
		containsText: (value, options) => match(options, `*${quoteString(value)}*`),
	};
}
