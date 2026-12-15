# Spec Delta

## MODIFIED Requirements

### Requirement: Origin validation

QuickApps SHALL require `event.source === window.parent` and validate the origin of every inbound editor message against explicitly configured valid allowed origins (`allowedOrigin`, see `app-configuration`) before acting on it. Typed outbound editor messages SHALL be addressed individually to each explicitly configured valid allowed origin, never to a wildcard. The host handshake and typed `{applicationName}/…` lifecycle messages are addressed to the resolved host instead (see "Host origin resolution").

#### Scenario: Allowed origins are configured as specific origins

- **WHEN** one or more valid explicit allowed origins are configured, and an inbound message's origin does not exactly match any of them
- **THEN** QuickApps SHALL discard the message without acting on it

#### Scenario: Several allowed origins are configured

- **WHEN** more than one valid explicit allowed origin is configured
- **THEN** QuickApps SHALL accept valid inbound parent messages from any of them, and SHALL address each outbound editor message to each distinct configured origin individually, so that only the embedding host whose origin matches receives it

#### Scenario: Allowed origin is configured as the wildcard or not configured

- **WHEN** no valid explicit allowed origins are configured, including an empty list, missing configuration, configuration loading failure, or a wildcard-only list
- **THEN** QuickApps SHALL reject inbound editor messages and SHALL NOT send outbound editor messages

#### Scenario: Wildcard and explicit origins are configured together

- **WHEN** the list contains `*` and one or more valid explicit origins
- **THEN** QuickApps SHALL ignore the wildcard and allow inbound and outbound editor traffic only for the valid explicit origins

#### Scenario: Another window uses an allowed origin

- **WHEN** a window other than the embedding parent sends a valid message from an allowed origin
- **THEN** QuickApps SHALL discard the message without acting on it

#### Scenario: Parent navigates after a message is prepared

- **WHEN** the parent navigates to a different origin before an editor message is delivered
- **THEN** the browser SHALL NOT deliver that message to the new origin unless it matches the explicit target origin
