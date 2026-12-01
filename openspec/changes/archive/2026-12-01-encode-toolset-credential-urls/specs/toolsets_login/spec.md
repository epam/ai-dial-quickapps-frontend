# Spec Delta

## MODIFIED Requirements

### Requirement: API key sign-in through chat-api

For a toolset that is not OAuth, `onLogin({ apiKey })` SHALL call `toolsetsApi.loginToolset` (`POST /api/v1/toolsets/{toolsetName}/login`) and `onLogout()` SHALL call `toolsetsApi.logoutToolset` (`POST /api/v1/toolsets/{toolsetName}/logout`) from `@epam/ai-dial-chat-api-client`, with `toolsetName` the id re-encoded per segment by `encodeDialPath` (the client then URL-encodes it as one path parameter). The body SHALL carry `url` set to the toolset id re-encoded per segment, `authenticationType: "API_KEY"`, and `credentialsLevel` `USER` for an id under `toolsets/public/` and `GLOBAL` otherwise; the login body SHALL also carry `apiKey`. No host message SHALL be posted.

Example login request and response:

```http
POST /api/v1/toolsets/toolsets%2Fuser-bucket%2Fjira/login
Content-Type: application/json

{ "url": "toolsets/user-bucket/jira", "credentialsLevel": "GLOBAL", "authenticationType": "API_KEY", "apiKey": "secret" }
```

```json
{ "success": true }
```

For an ID containing a space, both the path parameter and body `url` use the encoded form:

```json
{ "url": "toolsets/user-bucket/test%20toolset", "credentialsLevel": "GLOBAL", "authenticationType": "API_KEY", "apiKey": "secret" }
```

Example logout body: `{ "url": "toolsets/user-bucket/jira", "credentialsLevel": "GLOBAL", "authenticationType": "API_KEY" }`.

When the call resolves, the hook SHALL call `DataContext.refreshToolsets()` (`GET /api/v1/toolsets`), so the new status comes from the re-fetched list; the response body's `success` is not inspected. When the call or the refresh throws, the error SHALL be swallowed, the promise SHALL resolve, and the toolset's status SHALL be left as it was.

#### Scenario: Private toolset key added

- **WHEN** `onLogin({ apiKey: "secret" })` is called for API-key toolset `toolsets/user-bucket/jira` and chat-api answers 200
- **THEN** `loginToolset` SHALL be called with `toolsetLoginBodyDto` `{ "url": "toolsets/user-bucket/jira", "credentialsLevel": "GLOBAL", "authenticationType": "API_KEY", "apiKey": "secret" }`
- **AND** `refreshToolsets` SHALL be called

#### Scenario: Public toolset key added

- **WHEN** `onLogin({ apiKey: "secret-key" })` is called for an API-key toolset under `toolsets/public/`
- **THEN** the body's `credentialsLevel` SHALL be `USER`

#### Scenario: Login encodes special characters in the body URL

- **WHEN** `onLogin({ apiKey: "secret" })` is called for API-key toolset `toolsets/user-bucket/test toolset`
- **THEN** `loginToolset` SHALL receive `toolsetName` `toolsets/user-bucket/test%20toolset`
- **AND** `toolsetLoginBodyDto.url` SHALL be `toolsets/user-bucket/test%20toolset`

#### Scenario: Key deleted

- **WHEN** `onLogout()` is called for API-key toolset `toolsets/user-bucket/jira`
- **THEN** `logoutToolset` SHALL be called with `toolsetLogoutBodyDto` `{ "url": "toolsets/user-bucket/jira", "credentialsLevel": "GLOBAL", "authenticationType": "API_KEY" }`

#### Scenario: Logout encodes special characters in the body URL

- **WHEN** `onLogout()` is called for API-key toolset `toolsets/user-bucket/test toolset`
- **THEN** `logoutToolset` SHALL receive `toolsetName` `toolsets/user-bucket/test%20toolset`
- **AND** `toolsetLogoutBodyDto.url` SHALL be `toolsets/user-bucket/test%20toolset`

#### Scenario: Request fails

- **WHEN** `loginToolset` rejects (for example with a 401)
- **THEN** the `onLogin` promise SHALL resolve without rejecting
- **AND** `refreshToolsets` SHALL NOT be called and the status SHALL be unchanged
