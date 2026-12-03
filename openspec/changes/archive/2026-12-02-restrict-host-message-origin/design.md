# Design

## Context

See proposal.md. The app reads `customVariables.allowedOrigin` from chat-api and shares it with the editor. `allowed-origins.ts` currently treats missing lists or `*` as unrestricted, while `read-host-editor-message.ts` separately validates window source and message shape. Handshake and lifecycle traffic use a separate configured host connection.

## Goals / Non-Goals

**Goals:** Restrict editor messages to explicitly trusted origins consistently for all callers and fail closed on configuration errors.

**Non-Goals:** Altering host connector handshake, adding a new trust bootstrap, changing APIs, or managing deployment frame-ancestors policy.

## Decisions

- Centralize origin validation in the existing allowed-origins utilities and use the same normalized eligible origins for inbound matching and outbound fan-out. Parse HTTP(S) origins with URL, reject wildcard, opaque values, credentials, paths beyond `/`, queries and fragments, canonicalize and deduplicate. Retain existing string and array input formats. Never derive trust from the incoming event, referrer, or URL query parameters.
- Empty, invalid and missing configuration means no eligible origins. Preserve the existing source and message-shape checks. Do not rely on suppressing CodeQL or using a syntactic wildcard equivalent.
- Keep existing settings ownership and API request; no new React state, memoization, UI, strings, accessibility or direction behavior. The namespaced connector remains separately configured; this fix does not guarantee security of other messaging channels.

## Risks / Trade-offs

- [Hosts configured with `*` or no list lose editor communications] → Deploy explicit origins first and document the breaking migration.
- [Failed config request silently disables messaging] → Document the failure mode; ensure tests verify fail-closed behavior.
- [Browser implementations differ on iframe navigation and origin matching] → Add focused browser-level coverage if feasible, in addition to unit and integration tests.
- [Other connector channels have distinct policy] → Do not claim this change secures them; assess separately.

## Migration Plan

Set `CUSTOM_CLIENT_VARIABLES.allowedOrigin` to exact chat and admin origins in chat-api before deploying. Verify editor messaging for each host. Roll back the frontend if necessary, understanding the old wildcard behavior reintroduces the vulnerability.
