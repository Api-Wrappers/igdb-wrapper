/**
 * Checks that a webhook call came from IGDB, which sends the secret you
 * registered in the `X-Secret` header.
 */
export function verifyWebhookSecret(
	headers: Headers | Record<string, string | Array<string> | undefined>,
	secret: string,
): boolean {
	const sent =
		headers instanceof Headers
			? headers.get("x-secret")
			: Object.entries(headers).find(
					([name]) => name.toLowerCase() === "x-secret",
				)?.[1];
	return typeof sent === "string" && secret !== "" && isSame(sent, secret);
}

/** Takes the same time wherever the first difference is. */
function isSame(a: string, b: string): boolean {
	let difference = a.length ^ b.length;
	for (let i = 0; i < a.length; i++) {
		difference |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length);
	}
	return difference === 0;
}
