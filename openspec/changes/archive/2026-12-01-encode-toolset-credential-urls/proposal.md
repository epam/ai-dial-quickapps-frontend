# Proposal

## Why

API-key sign-in fails for toolsets whose IDs contain spaces or other characters requiring percent-encoding: `useToolsetCredentials` encodes the route parameter, but sends the raw ID in the request body's `url`, which chat-api rejects with HTTP 400 (Issue #10103). The same request construction is used by logout and should be made consistent as well.

## What Changes

- Encode the toolset ID in the API-key login and logout body `url` using the existing per-segment `encodeDialPath` helper, matching the canonical encoding already used for `toolsetName`.
- Add regression coverage for an ID containing a space, for both login and logout; retain the existing behavior for OAuth and ordinary IDs.

### Problem

The hook stores/receives decoded IDs, and `encodeDialPath` is already used for the path parameter. The body `url` currently receives the decoded ID unchanged (`src/hooks/use-toolset-credentials.ts:120-124,143-147`), unlike the canonical path encoding implemented by `src/utils/dial-client.ts:61-76`.

### Solution

Reuse `encodeDialPath(toolsetId)` for both body `url` values. This preserves path separators while percent-encoding each ID segment, and avoids introducing a second encoding rule.

### Non-goals

- Change OAuth login/logout host messaging or toolset ID decoding/display.
- Change chat-api endpoints, credential-level selection, error handling, or toolset refresh behavior.
- Add UI, translation strings, or new state/context.

### Alternatives considered

Keep the current raw body value and rely on chat-api to normalize it: rejected because the issue reports request validation rejects it before the flow starts. Encoding only spaces: rejected because reusing the existing per-segment encoder also handles other reserved characters consistently.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolsets_login`: specify that the API-key login/logout body `url` uses the toolset ID re-encoded per segment, and cover IDs containing characters that require encoding.

## Impact

- **Code/tests:** `src/hooks/use-toolset-credentials.ts` and `src/hooks/tests/use-toolset-credentials.test.tsx`.
- **API boundary:** Changes only the `url` value in API-key login/logout request bodies; no endpoint or dependency changes. This touches credentials/auth behavior and the chat-api request contract, so verify both operations.
- **Compatibility/rollback:** This is a correction for IDs requiring URL encoding; normal IDs are unchanged. No migration or persisted data is involved. Reverting the body encoding restores the current failure mode for such IDs.
- **i18n:** No new user-visible strings or translation keys.
- **RTL/direction:** None; no UI or directional layout changes.
- **Acceptance criteria:** API-key login and logout for a toolset ID containing a space send the encoded ID in both `toolsetName` and body `url`; ordinary IDs retain current behavior; OAuth remains unchanged; focused tests, type-check/build, and lint pass.
