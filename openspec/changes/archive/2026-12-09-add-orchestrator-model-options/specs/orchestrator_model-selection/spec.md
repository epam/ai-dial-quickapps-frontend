# Spec Delta

## ADDED Requirements

### Requirement: Model options block

The Configuration area SHALL present a **Model options** block directly below the Default model
block, always rendered, using the Default model block's own caption header style. State SHALL be
owned by the editor's form state (`useQuickApp2Form`) through a new `modelOptions: string[]`
field — the ids of additional orchestrator deployments. Model data SHALL come from the existing
`DataContext`; no new context, hook state owner, or chat-api request SHALL be introduced.

#### Scenario: Block header is always rendered

- **WHEN** the editor renders the Configuration area
- **THEN** a heading with the text from `ApplicationEditorI18nKeys.OrchestratorModelOptions`
  ("Model options") SHALL be displayed, visually uppercased, directly below the Default model
  block, in the same ungrouped section with no divider between the two, using the same caption
  heading style (an uppercase caption with an end-aligned action in the header row) the Default
  model block uses
- **AND** an **Add** button (`ButtonsI18nKeys.Add`, leading plus icon) SHALL be displayed at the
  end side of the same header row
- **AND** the block SHALL be exposed as a `section` whose accessible name is the heading text

#### Scenario: Empty state

- **WHEN** `modelOptions` is empty
- **THEN** the block SHALL show the description text from
  `ApplicationEditorI18nKeys.OrchestratorModelOptionsDescription` below the header
- **AND** no row SHALL be rendered

#### Scenario: Populated state

- **WHEN** `modelOptions` has one or more ids
- **THEN** no description text SHALL be rendered
- **AND** one row per id SHALL be rendered, in `modelOptions` order

### Requirement: Model options row content

Each row SHALL show the attached model's icon, localized name and version, and a remove action,
matching the existing Skills row's `AddOnListItem`-based layout and interaction. Row content
SHALL be memoised the same way the Default model card's `selectedItem` already is.

#### Scenario: Row content

- **WHEN** an attached id resolves to a loaded model
- **THEN** its row SHALL show the model icon (initials of the name when `iconUrl` is absent or
  fails), the localized name, and the version as secondary text next to the name
- **AND** a remove control labelled with `ApplicationEditorI18nKeys.OrchestratorModelOptionsRemove`
  interpolated with the model's name SHALL be shown

#### Scenario: Remove a row

- **WHEN** the user activates a row's remove control
- **THEN** that id SHALL be removed from `modelOptions`
- **AND** focus SHALL land on the list the same way `useListRemoveFocus` already keeps it for the
  Skills row, so removing a row never strands focus

#### Scenario: Attached id is not yet loaded

- **WHEN** the models have not finished loading and an attached id has no resolved model yet
- **THEN** the row SHALL show the raw id as a fallback name, the same way the Skills row falls
  back to `getEntityNameFromId`

### Requirement: Add models picker (multi-select)

The **Add** action SHALL open a picker offering the same model set as the Default model block's
**Change** picker — tool-supporting, non-hidden-folder models — with checkbox multi-selection
instead of single selection. The current `model` (default) id SHALL be excluded from the
selectable rows. The picker's own state SHALL be local and SHALL reset on close, otherwise
matching the Default model picker's "Model picker catalog list" requirement.

#### Scenario: Picker opens pre-checked with the current selection

- **WHEN** the user activates **Add** on the Model options block
- **THEN** a dialog named with `ApplicationEditorI18nKeys.OrchestratorModelOptionsAdd` ("Add
  models") SHALL open
- **AND** the rows whose id is already in `modelOptions` SHALL open checked
- **AND** the row whose id equals the current `model` value SHALL NOT be listed

#### Scenario: Select several and confirm

- **WHEN** the user checks one or more additional rows and activates **Add**
  (`ButtonsI18nKeys.Add`)
- **THEN** `modelOptions` SHALL become the full checked id set
- **AND** the picker SHALL close

#### Scenario: Select all

- **WHEN** the user activates the select-all checkbox
- **THEN** every currently listed row SHALL become checked, the same way the Skills picker's
  select-all (`ApplicationEditorI18nKeys.SkillsSelectAll`-equivalent label,
  `ApplicationEditorI18nKeys.OrchestratorModelOptionsSelectAll`) already behaves

#### Scenario: Discard

- **WHEN** the user activates **Cancel**, the × control, presses Escape, or clicks outside the
  dialog
- **THEN** the picker SHALL close and `modelOptions` SHALL remain unchanged

### Requirement: Default model and model options stay disjoint

A deployment id SHALL never be both the current `model` and a member of `modelOptions` at the
same time, so the editor can never author a manifest with a duplicated deployment id across the
default and the additional entries.

#### Scenario: Picking the current default as an additional model is not offered

- **WHEN** the Add models picker (model options) opens
- **THEN** the row for the current `model` id SHALL be excluded, as stated in "Add models picker
  (multi-select)"

#### Scenario: Picking an additional model as the new default

- **WHEN** the user opens the Default model block's **Change** picker and confirms a model id
  that is currently in `modelOptions`
- **THEN** `model` SHALL become that id, as the existing "Confirm with Add" scenario already
  states
- **AND** that id SHALL be removed from `modelOptions`, since it is now represented by the
  default entry

### Requirement: Model options status

An attached id that is no longer loaded, or no longer tool-capable, SHALL be flagged on its row
without blocking save, reusing the existing unavailable-status message
(`AddOnsUnavailableRemovalRequired`) with entity type label `OrchestratorModel` ("Model") — the
same non-blocking pattern the Skills row uses, unlike the Default model card's blocking
validation error, since removing a historical pick is the author's call.

#### Scenario: Attached model no longer available

- **WHEN** the catalog has loaded and an attached id is not among the loaded deployments
- **THEN** its row SHALL show the unavailable-removal-required message below the row

#### Scenario: Attached model no longer tool-capable

- **WHEN** an attached id resolves to a loaded model whose `features.tools` is falsy
- **THEN** its row SHALL show the same unavailable-removal-required message

#### Scenario: Catalog not yet ready

- **WHEN** the `DataContext` status is `idle` or `loading`
- **THEN** no unavailable status SHALL be shown for any row, the same way the Skills row waits
  for `isCatalogReady`

### Requirement: Model options duplicate validation

The form SHALL reject, with a blocking validation error, a `modelOptions` list that contains a
duplicate id or an id equal to `model`. This can only be produced by hand-editing the manifest
through the JSON editor (`EditJsonLink`), since the Add models picker and the disjointness rule
above already prevent it through the UI; the check exists so the editor can never save a manifest
the backend would reject at load for "duplicate deployment id".

#### Scenario: Duplicate within model options

- **WHEN** `modelOptions` contains the same id twice
- **THEN** a validation error `ApplicationEditorI18nKeys.OrchestratorModelOptionsDuplicate` SHALL
  be shown on the Model options block
- **AND** a manual save SHALL be blocked, sending the same translated text in SaveError
  (`application_editing`, "Save trigger gating")

#### Scenario: Model options id equals the default model

- **WHEN** `modelOptions` contains the current `model` id
- **THEN** the same `OrchestratorModelOptionsDuplicate` error SHALL be shown and save SHALL be
  blocked

### Requirement: Reading `orchestrator.deployments` on load

When the loaded application's `application_properties.orchestrator` has a `deployments` array,
the editor SHALL read it instead of `deployment`: the `default: true` entry becomes `model`,
every other entry's `deployment_id` becomes `modelOptions`, in array order. A manifest with only
`orchestrator.deployment` SHALL be read exactly as the existing "Initial model for an application
without a stored model" and "Stored model is kept" requirements describe, with `modelOptions`
empty.

#### Scenario: Deployments list with a flagged default

- **WHEN** `orchestrator.deployments` is `[{deployment_id: "model-a"}, {deployment_id: "model-b",
  default: true}, {deployment_id: "model-c"}]`
- **THEN** `model` SHALL be `"model-b"`
- **AND** `modelOptions` SHALL be `["model-a", "model-c"]`

#### Scenario: No entry flagged default

- **WHEN** `orchestrator.deployments` has two or more entries and none has `default: true`
- **THEN** the first entry's `deployment_id` SHALL be read as `model`
- **AND** the remaining entries' ids SHALL be read as `modelOptions`

#### Scenario: More than one entry flagged default

- **WHEN** `orchestrator.deployments` has more than one entry with `default: true`
- **THEN** the first flagged entry's `deployment_id` SHALL be read as `model`
- **AND** every other entry's id, default-flagged ones included, SHALL be read as `modelOptions`

#### Scenario: Legacy manifest is unaffected

- **WHEN** `application_properties.orchestrator` has `deployment` and no `deployments`
- **THEN** `modelOptions` SHALL be empty
- **AND** `model` SHALL resolve exactly as today

### Requirement: Writing `orchestrator.deployments` on save

`buildQuickApp2Config` SHALL write `orchestrator.deployment` exactly as today when `modelOptions`
is empty. When `modelOptions` is non-empty, it SHALL write `orchestrator.deployments` instead
(never both): the default entry first, then one entry per `modelOptions` id in order. A
hand-authored entry field (e.g. `display_name`) SHALL be preserved across saves for ids still
present, except `parameters.temperature`, which instead follows "Shared temperature propagates
to applicable deployments".

#### Scenario: No additional models

- **WHEN** `modelOptions` is empty
- **THEN** the saved config SHALL have `orchestrator.deployment` with `deployment_id: model`
- **AND** SHALL NOT have an `orchestrator.deployments` key

#### Scenario: One or more additional models

- **WHEN** `modelOptions` is `["model-a", "model-b"]` and `model` is `"model-c"`
- **THEN** the saved config SHALL have `orchestrator.deployments` equal to (order preserved) an
  entry for `"model-c"` with `default: true`, then an entry for `"model-a"`, then one for
  `"model-b"`
- **AND** each entry's `parameters.temperature` SHALL follow "Shared temperature propagates to
  applicable deployments"
- **AND** the saved config SHALL NOT have an `orchestrator.deployment` key

#### Scenario: Hand-authored entry fields survive an unrelated save

- **WHEN** the loaded manifest's `orchestrator.deployments` already has an entry for an id still
  present in `modelOptions`, carrying a `display_name` added through the JSON editor
- **AND** the user saves after changing an unrelated field (e.g. `instructions`)
- **THEN** that entry's `display_name` SHALL be unchanged in the saved config

### Requirement: Shared temperature propagates to applicable deployments

The Advanced Settings Temperature control SHALL apply to every deployment entry whose own model
supports temperature, not only the default entry, mirroring how it already governs the one model
that exists before this change. An entry already loaded with its own explicit
`parameters.temperature` SHALL keep that value unchanged by later saves, so a per-deployment
value set through the JSON editor is never silently replaced by the shared control.

#### Scenario: Entry with no prior explicit temperature gets the shared value

- **WHEN** an additional entry's model supports temperature and the entry, as loaded, had no
  explicit `parameters.temperature`
- **THEN** on save, that entry's `parameters.temperature` SHALL equal the Advanced Settings
  Temperature control's current value

#### Scenario: Entry with a prior explicit temperature keeps it

- **WHEN** an additional entry, as loaded, already had its own explicit `parameters.temperature`
  (e.g. set through the JSON editor to a value different from the default entry's)
- **THEN** on save, that entry's `parameters.temperature` SHALL remain unchanged, regardless of
  the Advanced Settings Temperature control's current value

#### Scenario: Entry's model does not support temperature

- **WHEN** an additional entry's model is loaded and does not support temperature
- **THEN** on save, that entry SHALL have no `parameters.temperature` key, even if one was
  explicitly loaded for it

#### Scenario: Entry's model is not loaded yet

- **WHEN** an additional entry's model has not finished loading
- **THEN** on save, that entry's `parameters.temperature` SHALL be left exactly as loaded (added
  only if it already had one; never added, never removed)

#### Scenario: Temperature control stays available for an additional model

- **WHEN** the default model does not support temperature but a loaded additional model does
- **THEN** the Advanced Settings Temperature control SHALL remain available (not hidden or
  disabled), so the author can still drive that additional model's value
