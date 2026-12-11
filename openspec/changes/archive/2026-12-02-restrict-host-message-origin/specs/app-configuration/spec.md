# Spec Delta

## MODIFIED Requirements

### Requirement: Custom variable value types

`fetchAppSettings` SHALL accept a custom variable only in its expected type and SHALL treat any other value as not set:

- `codeInterpreterEnabled`, `webFetchEnabled` and `addAttachmentEnabled` SHALL turn their feature on only when the value is the JSON boolean `true`; any other value, including the string `"true"`, or a missing key SHALL resolve to `false`.
- `dialAdminHost` and `dialChatHost` SHALL be used only when the value is a string.
- `allowedOrigin` SHALL be accepted either as a single string of origins separated by commas and/or whitespace, or as an array of strings. Each entry SHALL be trimmed; a single trailing `/` on an otherwise valid origin SHALL be removed without converting invalid path-bearing entries to origins. Empty and non-string entries SHALL be dropped; any other value SHALL resolve to an empty list.
- When `customVariables` is missing or not an object, all three feature flags SHALL be `false`, both host keys absent and `allowedOrigins` an empty list.

The parsing lives in `readCustomVariables` (`src/utils/dial-client.ts`) and `parseAllowedOrigins` (`src/utils/allowed-origins.ts`). RTL impact: none.

#### Scenario: Feature flag given as a string

- **WHEN** `customVariables` is `{ "webFetchEnabled": "true" }`
- **THEN** `isWebFetchEnabled` SHALL be `false`

#### Scenario: Host given as a non-string

- **WHEN** `customVariables` is `{ "dialAdminHost": 42 }`
- **THEN** `dialAdminHost` SHALL be absent from the settings

#### Scenario: Allowed origins as a separated string

- **WHEN** `customVariables.allowedOrigin` is `"https://chat.example.com https://admin.example.com/"`
- **THEN** `allowedOrigins` SHALL be `["https://chat.example.com", "https://admin.example.com"]`

#### Scenario: Allowed origins as an array

- **WHEN** `customVariables.allowedOrigin` is `["https://chat.example.com", " https://admin.example.com ", 1, ""]`
- **THEN** `allowedOrigins` SHALL be `["https://chat.example.com", "https://admin.example.com"]`

#### Scenario: Custom variables missing

- **WHEN** the client config has no `customVariables` object
- **THEN** `isCodeInterpreterEnabled`, `isWebFetchEnabled` and `isAddAttachmentEnabled` SHALL be `false`
- **AND** `dialAdminHost` and `dialChatHost` SHALL be absent
- **AND** `allowedOrigins` SHALL be `[]`

#### Scenario: Invalid paths are not normalized into trusted origins

- **WHEN** `allowedOrigin` contains `"https://chat.example.com///"`
- **THEN** it SHALL NOT authorize `https://chat.example.com`

### Requirement: Allowed origins configure postMessage validation

`allowedOrigins` (from `customVariables.allowedOrigin`) SHALL be the allowed-origin list that the editor's postMessage handling checks inbound messages against and addresses outbound messages to, as specified in `host-integration` ("Origin validation"). Only explicit HTTP or HTTPS origins without credentials, paths other than a trailing slash, query, or fragment SHALL be eligible; wildcard, opaque, malformed and other entries SHALL NOT grant access. Equivalent origins SHALL be canonicalized and deduplicated. It SHALL be read by `EditorClient` (inbound save/reset messages and outbound editor messages), by `DataContext` (proactive toolset login results), by `useToolsetCredentials` (toolset login requests and results) and by the agent details popup (application credentials requests, via `requestApplicationCredentials`). The root route's handshake messages SHALL NOT use this list; they target the host origin chosen from the host keys. RTL impact: none.

#### Scenario: Configured origins reach the validators

- **WHEN** `customVariables.allowedOrigin` is `"https://chat.example.com"`
- **THEN** `AppContext.settings.allowedOrigins` SHALL be `["https://chat.example.com"]`
- **AND** origin checks for inbound messages SHALL use that list as specified in `host-integration`

#### Scenario: Invalid entries do not grant access

- **WHEN** `allowedOrigin` contains malformed, opaque, wildcard, credential-bearing, path-bearing, query-bearing or fragment-bearing entries together with an explicit valid origin
- **THEN** only the valid explicit origin SHALL be eligible for editor traffic

#### Scenario: Equivalent origins are deduplicated

- **WHEN** configured entries represent the same HTTP or HTTPS origin, including equivalent default ports or hostname casing
- **THEN** that origin SHALL be addressed at most once for an outbound editor message

#### Scenario: No eligible origin is available

- **WHEN** configuration is missing, fails to load, or contains no eligible origin
- **THEN** no inbound or outbound editor messages SHALL be permitted
