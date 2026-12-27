import type { Condition } from "../types/query.types";
import { MATCHES_EVERYTHING, MATCHES_NOTHING, rawCondition } from "./operators";

export interface WhereHelpers {
	/** Joins conditions with | (OR). Without any it matches nothing. */
	or(...conditions: Array<Condition>): Condition;
	/** Joins conditions with & (AND). Without any it matches everything. */
	and(...conditions: Array<Condition>): Condition;
	/** Adds an APICalypse filter expression, in brackets. */
	raw(expression: string): Condition;
}

export const whereHelpers: WhereHelpers = {
	or(...conditions) {
		if (conditions.some(({ constant }) => constant === true)) {
			return MATCHES_EVERYTHING;
		}
		return join(conditions, " | ", MATCHES_NOTHING);
	},
	and(...conditions) {
		if (conditions.some(({ constant }) => constant === false)) {
			return MATCHES_NOTHING;
		}
		return join(conditions, " & ", MATCHES_EVERYTHING);
	},
	raw: rawCondition,
};

function join(
	conditions: Array<Condition>,
	separator: string,
	whenEmpty: Condition,
): Condition {
	const relevant = conditions.filter(({ constant }) => constant === undefined);
	return relevant.length === 0
		? whenEmpty
		: { raw: `(${relevant.map(({ raw }) => raw).join(separator)})` };
}
