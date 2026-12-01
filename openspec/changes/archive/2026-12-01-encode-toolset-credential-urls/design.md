# Design

## Context

See `proposal.md` for the reported failure and scope. The hook receives decoded toolset IDs; it already passes `encodeDialPath(toolsetId)` as the API client's path parameter while the login/logout request-body `url` is currently raw. `encodeDialPath` encodes each slash-delimited segment and preserves separators (`src/utils/dial-client.ts:61-76`). The focused hook tests mock that helper as an identity function today, so their current fixtures do not exercise encoding.

## Goals / Non-Goals

**Goals:**
- Make API-key login and logout body URLs use the same canonical per-segment encoding as the route parameter.
- Add regression tests that prove a literal space becomes `%20` for both operations.

**Non-Goals:**
- Change OAuth host messaging, ID parsing/display, credentials-level selection, or API endpoints.
- Add state, context, dependencies, UI, or localization.

## Decisions

1. **Use the existing `encodeDialPath` result for the body `url`.** This keeps body and path values consistent and applies the established encoding behavior to every segment rather than handling spaces with a one-off replacement. A separate body-specific encoder would duplicate logic; encoding only the request path leaves the reported validation error unchanged.
2. **Make the test mock encode path segments faithfully and add special-character fixtures.** The current identity mock hides the production encoding behavior. Updating it to mirror `encodeDialPath` and asserting the encoded URL for login and logout verifies both the helper integration and request DTO construction. Existing simple-ID tests continue to protect unchanged behavior.
3. **Keep the change at the hook/API boundary.** No context or state ownership changes are needed; the hook continues to own the login/logout request orchestration and `DataContext` continues to own refreshed auth status.

## Risks / Trade-offs

- [If an upstream consumer unexpectedly expects a decoded body URL] → Issue #10103 reports chat-api rejects the raw value during URL validation; the body will use the same canonical encoded ID already used for the route. Confirm with regression tests for both operations.
- [Tests could pass while the generated client transforms body data unexpectedly] → The hook tests assert the arguments passed to the typed client; no client or dependency behavior is changed. The issue's 400 response identifies validation of the raw body value as the current failure point.

## Migration Plan

No migration or data change is required. Deploy the frontend change normally. Rollback is a source revert of the two body-field assignments and their regression tests; that restores the prior behavior for IDs requiring encoding.
