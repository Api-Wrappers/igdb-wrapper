# Error Handling

Failed requests throw errors that keep the HTTP status and IGDB's explanation. Check them with guards, which also work when two copies of the library are installed.

```ts
import {
  isApiError,
  isAuthError,
  isNotFoundError,
  isRateLimitError,
  isTimeoutError,
} from "@api-wrappers/igdb-wrapper";

try {
  await client.games.findById(1942);
} catch (error) {
  if (isNotFoundError(error)) {
    console.log("No such game");
  } else if (isAuthError(error)) {
    console.error("Check TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET");
  } else if (isRateLimitError(error)) {
    console.warn(`Rate limited, retry in ${error.retryAfterMs ?? "a few"} ms`);
  } else if (isTimeoutError(error)) {
    console.warn("IGDB took too long");
  } else if (isApiError(error)) {
    console.error(error.status, error.message);
  } else {
    throw error;
  }
}
```

| Error | When | Extra |
|---|---|---|
| `AuthError` | Twitch rejected the credentials, or IGDB refused a fresh token | `status` |
| `NotFoundError` | `findById()`, `findBySlug()` or `firstOrThrow()` found nothing, or IGDB answered 404 | `status` |
| `RateLimitError` | IGDB answered 429 and the retries ran out | `retryAfterMs` |
| `ApiError` | Any other failed response. The errors above extend it. | `status`, `responseBody` |
| `TimeoutError` | `timeoutMs` or `deadlineMs` ran out | |
| `ValidationError` | A bad argument, such as `limit(0)`. Nothing was sent. | |

`isApiCoreError()` matches all of them. A network failure is the error `fetch` threw, and a cancelled call throws your signal's reason.

A query IGDB rejects is an `ApiError` with status 400:

```
POST /v4/games failed with status 400: Syntax Error - Expecting a STRING as input
```

## What is handled for you

- Queries are retried on network errors, 429 and 5xx: 3 attempts by default. Creating or testing a webhook is never repeated.
- A token that IGDB no longer accepts is replaced once, and the request is sent again.
