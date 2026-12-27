# Roadmap

This roadmap keeps future work focused on the package's main promise: a
type-safe IGDB client that avoids brittle APICalypse strings without blocking
raw IGDB access when needed.

## Ideas

- Recipes for background syncs that combine `paginate()` with `updated_at`.
- Typed webhook payloads for each endpoint.
- Helpers for time-to-beat and popularity data.

## Not Planned Right Now

- Hiding APICalypse completely. IGDB adds syntax and endpoints over time, so raw
  escape hatches will remain part of the public API.
- Browser-only credentials flow. Twitch client secrets should stay server-side.
