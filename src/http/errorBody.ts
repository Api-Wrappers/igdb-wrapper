import { isPlainObject } from "@api-wrappers/api-core";

/**
 * The reason in an IGDB or Twitch error body. IGDB sends
 * `[{ title, status, cause }]` or `{ message }`, Twitch `{ status, message }`.
 */
export function describeErrorBody(body: unknown): string | undefined {
	const details = Array.isArray(body) ? body[0] : body;
	if (!isPlainObject(details)) return undefined;
	const parts = [details.title, details.cause, details.message].filter(
		(part) => typeof part === "string" && part !== "",
	);
	return parts.length > 0 ? parts.join(" - ") : undefined;
}
