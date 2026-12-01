# Proposal

## Why

### Problem

The editor currently accepts parent messages from any origin and sends potentially sensitive application data using a wildcard target when `allowedOrigin` is empty or contains `*` (`src/utils/allowed-origins.ts:32`). A malicious embedding parent can receive data or send commands. CodeQL reports the unrestricted outbound target.

### Solution

Require explicit trusted origins for editor message traffic and fail closed if configuration is missing, empty, invalid, or wildcard-only. Never send editor messages to a wildcard target. Preserve exact-origin fan-out for configured hosts and parent-window and payload checks.

### Non-goals

Changing the host protocol, authentication, connector handshake, or deployment CSP is out of scope. The separate host handshake and lifecycle connection are not a substitute for the editor allowlist and remain unchanged.

### Acceptance criteria

Inbound and outbound editor messages are restricted to explicitly configured valid origins; empty, wildcard-only and failed configuration allow no traffic. A mixed wildcard and explicit list uses only explicit origins. Configuration and migration are documented, security regressions are tested, and build, lint and tests pass.

## What Changes

- **BREAKING**: Unconfigured or wildcard-configured hosts must configure explicit allowed origins to exchange editor messages. Existing deployments relying on unrestricted traffic lose that traffic until configured.
- Filter wildcard and invalid entries; preserve usable explicit entries and individually target them. No inferred origin or wildcard bootstrap establishes trust.
- Explain the migration and fail-closed behavior in operational documentation.

### Alternatives and compatibility

Keeping wildcard for compatibility leaves the reported leak and inbound command risk. Trusting a browser referrer or arbitrary inbound parent would not establish authorization. Explicit configuration is the selected fail-closed approach. Configure hosts before rollout; rollback to the previous version restores behavior but also restores the vulnerability.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `host-integration`: Restrict inbound and outbound editor messages to explicitly configured origins.
- `app-configuration`: Define filtering and fail-closed consequences of missing or invalid allowed-origin settings.

## Impact

Cross-cutting host integration: editor messaging, configuration parsing, tests, host deployment configuration and README. The host handshake and namespaced connector path require separate security scrutiny but are not changed here. No auth or chat-api endpoint changes, new dependencies, user-visible strings, i18n, or RTL impact.
