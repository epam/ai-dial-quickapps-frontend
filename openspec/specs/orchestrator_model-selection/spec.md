# Orchestrator Model Selection Specification

## Purpose

Defines how the Quick App editor presents and changes the orchestrator model in the Configuration column: the Default model block, the selected-model card and the model picker it opens (a catalog list with search, From filter, sort and single selection confirmed with Add). The orchestrator temperature and process-files controls live in the Advanced Settings popup (`application_advanced-settings`). State stays in the editor's form state (`useQuickApp2Form`) through the `model` field, and model data comes from `DataContext`; the picker keeps its search, filter, sort and highlighted row in local state.

## Requirements

### Requirement: Default model block (editable)

The Configuration area SHALL present the orchestrator model selection as a **Default model** block. The block SHALL have a caption heading and an end-aligned **Change** action in the same header row, with the selected-model card below the header. State SHALL remain owned by the editor's form state (`useQuickApp2Form` in `src/hooks/use-quick-app2-form.ts`) through the existing `model` field. Model data SHALL come from the existing `DataContext` (`useDataContext`). No new context, hook state owner, or chat-api request SHALL be introduced.

This change introduces no chat-api endpoint. Models continue to come from the existing `DataContext` load, `deploymentsApi.listDeployments({ interfaceType: [ListDeploymentsInterfaceTypeEnum.Chat] })` in `src/utils/dial-client.ts`.

#### Scenario: Block header is rendered

- **WHEN** the editor renders the Configuration area
- **THEN** a heading with the text from `ApplicationEditorI18nKeys.OrchestratorDefaultModel` ("Default model") SHALL be displayed, visually uppercased
- **AND** a button labelled with `ButtonsI18nKeys.Change` and a leading pencil icon SHALL be displayed at the end side of the same header row
- **AND** the block SHALL be exposed as a `section` whose accessible name is the heading text

#### Scenario: Change opens the model picker

- **WHEN** the user activates the **Change** button by pointer or keyboard (Enter/Space)
- **THEN** the model picker popup defined by "Model picker catalog list" SHALL open
- **AND** the `model` form value SHALL change only when the user confirms a highlighted row with **Add**, as defined by "Model picker single selection"

### Requirement: Picker offers only models

The model picker opened by **Change** SHALL list only deployments of `type: 'model'` that support tools (`features.tools`) and are not in a hidden DIAL folder. Applications (agents), including the application being edited, SHALL NOT be listed. A previously saved value that is an application SHALL remain displayed on the selected-model card.

#### Scenario: Applications are not offered

- **WHEN** the loaded deployments include tool-supporting models, models without tools, and applications
- **AND** the user opens the picker
- **THEN** only the tool-supporting models SHALL be listed

#### Scenario: Saved application is still shown

- **WHEN** the `model` form value is an application deployment id
- **THEN** the selected-model card SHALL show that application with the same `Model` type label as any selection
- **AND** the user SHALL be able to replace it only with a model from the picker

### Requirement: Model picker catalog list

The model picker SHALL be a modal dialog presenting models as a catalog list, matching the DIAL chat catalog list. It SHALL use `@epam/ai-dial-catalog`'s `ListView` (entity type `MODEL`) for the table and its `Filter` for the From filter. It SHALL NOT show Favorites/Catalog tabs, a grid/list view toggle, a favorites column, row checkboxes, or a details panel.

Layout, top to bottom:

- dialog header: title from `ApplicationEditorI18nKeys.OrchestratorChangeModel` ("Change model") and a close (×) control, separated from the body by a divider,
- a heading row: `ApplicationEditorI18nKeys.OrchestratorCatalogTitle` ("Models catalog") followed by the number of rows currently listed, and the sort menu at the end side,
- a search input (placeholder `ApplicationEditorI18nKeys.OrchestratorSearchPlaceholder`, "Search models…") followed by the From filter,
- the list with columns **Name**, **Type**, **Folder**, **Tags**,
- a footer, separated from the list by a divider, with **Cancel** (ghost) and **Add** (neutral) at the end side.

The picker state (search query, filter, sort, highlighted row) SHALL be local `useState` in the picker component and SHALL reset when the picker closes. No new context SHALL be introduced. The `DialModel` → `CatalogItem` mapping SHALL be a pure util memoised with `useMemo` on the model list, user bucket and language; the filtered/sorted rows SHALL be memoised on those plus query, filter and sort.

#### Scenario: Picker opens with the catalog list

- **WHEN** the user opens the picker and models have loaded
- **THEN** a dialog named "Change model" SHALL be displayed
- **AND** it SHALL contain the "Models catalog" heading with the row count, a search box, a "From" filter button, a sort menu showing "Recently updated", and a list with column headers Name, Type, Folder and Tags
- **AND** no checkbox, tab or view toggle SHALL be rendered

#### Scenario: Row content

- **WHEN** a tool-supporting model `models/gemini__1.0.3` with name "Google Gemini 3.5 Flash Lite", version `1.0.3`, topics `["Business", "Domain"]` and an `iconUrl` is listed
- **THEN** its Name cell SHALL show the icon (initials of the name when `iconUrl` is absent or fails), the localized name and the version `1.0.3` as secondary text
- **AND** its Type cell SHALL show the catalog's model type label
- **AND** its Folder cell SHALL show a folder icon and the deepest segment of the path made of the scope label (`CatalogI18nKeys.FolderPersonal` / `CatalogI18nKeys.FolderSharedScope` / `BasicI18nKeys.Organization`) followed by the folder segments — e.g. "Organization" for `models/gemini__1.0.3`, or "folder1" for a model under a public sub-folder, with the full path "Organization / folder1" in a tooltip and in screen-reader text
- **AND** its Tags cell SHALL show "Business" and "Domain" as tags

#### Scenario: Each version is its own row

- **WHEN** an entity has versions `1.0.0` and `2.0.0`
- **THEN** the list SHALL show two rows with the same name, one per version, and no version dropdown

#### Scenario: Folder is unknown

- **WHEN** the scope of a model cannot be determined (e.g. its bucket is not public and the user bucket has not loaded)
- **THEN** the Folder cell SHALL be empty for that row and the row SHALL still be selectable

### Requirement: Model picker search, filter and sort

The picker SHALL let the user narrow and reorder the rows. The heading count SHALL equal the number of rows after search and filter.

#### Scenario: Search by name

- **WHEN** the user types "gem" in the search box
- **THEN** only rows whose localized name contains "gem" (case-insensitive, trimmed) SHALL be listed, and matching text SHALL be highlighted in the Name cell
- **AND** clearing the search (clear button labelled by `BasicI18nKeys.ClearSearch`) SHALL restore all rows

#### Scenario: Filter by topic

- **WHEN** the user opens **From**, checks the topic "Business" and applies the filter
- **THEN** only rows that have the topic "Business" SHALL be listed
- **AND** the button label SHALL summarise the active filter as the catalog `Filter` does (e.g. "From: 1 of 3")
- **AND** the topic list SHALL contain the distinct topics of the selectable models

#### Scenario: Filter to my models

- **WHEN** the user checks "My" (`CatalogI18nKeys.BrowseSettingsMy`) in the From filter
- **THEN** only rows whose id is in the user's personal bucket SHALL be listed

#### Scenario: Sort

- **WHEN** the picker opens
- **THEN** rows SHALL be sorted by "Recently updated" (`updatedAt` descending; rows without `updatedAt` last)
- **AND** the sort menu SHALL also offer "Newest" and "Name A-Z" (`CatalogI18nKeys.SortsUpdated`, `CatalogI18nKeys.SortNewest`, `CatalogI18nKeys.SortNameAZ`), and choosing one SHALL reorder the rows
- **AND** the sort trigger SHALL be labelled with the applied order, as in the chat catalog (the kit's `Button` derives its accessible name from that label); `ButtonsI18nKeys.Sort` ("Sort") SHALL be used only as a fallback when no option matches

#### Scenario: No results

- **WHEN** search or filter leave no rows
- **THEN** the list area SHALL show the `BasicI18nKeys.NoResults` empty state with a search icon
- **AND** the count SHALL show 0 and **Add** SHALL be disabled

### Requirement: Model picker single selection

The picker SHALL support selecting exactly one model and SHALL commit it only on **Add**.

#### Scenario: Current value is pre-highlighted

- **WHEN** the picker opens and the current `model` value is one of the listed rows
- **THEN** that row SHALL be shown as selected (accent border, tint and check mark from the catalog list)
- **AND** **Add** SHALL be enabled

#### Scenario: Highlight another row

- **WHEN** the user clicks a row, or focuses it and presses Enter
- **THEN** that row SHALL become the only selected row
- **AND** the `model` form value SHALL NOT change yet and the picker SHALL stay open

#### Scenario: Confirm with Add

- **WHEN** a row is selected and the user activates **Add** (`ButtonsI18nKeys.Add`)
- **THEN** the `model` form value SHALL be set to that row's deployment id (including its version suffix)
- **AND** the picker SHALL close

#### Scenario: Discard

- **WHEN** the user activates **Cancel** (`ButtonsI18nKeys.Cancel`), the × control, presses Escape, or clicks outside the dialog
- **THEN** the picker SHALL close and the `model` form value SHALL remain unchanged
- **AND** reopening the picker SHALL show the current value selected with search, filter and sort reset

#### Scenario: Nothing selected

- **WHEN** the current value is not among the listed rows (e.g. a saved application, or filtered out) and the user has not clicked a row
- **THEN** **Add** SHALL be disabled

#### Scenario: Selected row hidden by search

- **WHEN** the user selects a row and then types a search that hides it
- **THEN** the selection SHALL be kept, **Add** SHALL remain enabled and confirm that row

### Requirement: Model picker loading and error states

The picker SHALL keep explicit loading, error and empty states while preserving the header and footer.

#### Scenario: Models loading

- **WHEN** the `DataContext` status is `idle` or `loading`
- **THEN** the list area SHALL show a spinner with accessible label `DeploymentSelectorI18nKeys.Loading`
- **AND** **Add** SHALL be disabled

#### Scenario: Load error

- **WHEN** the `DataContext` status is `error`
- **THEN** the list area SHALL show `DeploymentSelectorI18nKeys.Error` and a **Retry** button (`ButtonsI18nKeys.Retry`) that calls `refreshAll`. Below the title it SHALL show `DataContext.error`, which is the chat-api error message of the failed load (`getChatApiErrorMessage`), or nothing when the failure carries none; the raw client or browser error text SHALL NOT be shown

#### Scenario: No selectable models

- **WHEN** models have loaded, no search or filter is active, and none is selectable
- **THEN** the list area SHALL show the `BasicI18nKeys.NotAvailable` empty state

### Requirement: Model picker accessibility and direction

The picker SHALL be keyboard operable and follow the document direction.

#### Scenario: Keyboard

- **WHEN** the picker opens
- **THEN** focus SHALL move into the dialog, and Tab SHALL reach search, From, sort, the list, Cancel and Add in reading order
- **AND** the list SHALL be exposed as a grid with an accessible name from `ApplicationEditorI18nKeys.OrchestratorCatalogTitle`
- **AND** arrow keys SHALL move focus between rows, and Enter or Space on a focused row SHALL select it as a click does

#### Scenario: Right-to-left document

- **WHEN** the document direction is `rtl` (as when an RTL locale is active — none ships yet, see `i18n`)
- **THEN** the heading SHALL be at the start (right) and the sort menu at the end (left); the search precedes the From filter from the right; the list columns SHALL run Name → Tags from right to left; Cancel/Add SHALL be at the end (left)
- **AND** no icon in the picker SHALL be mirrored (folder, filter funnel, chevron-down, search, check and × are not directional)

### Requirement: Selected-model card uses the shared entity header

The selected-model card SHALL render its identity row with `@epam/ai-dial-ui-kit`'s `EntityIdentity`, so the editor and the DIAL chat catalog present entities the same way. The name SHALL be a heading one level below the block caption. The featured chip SHALL NOT be shown.

#### Scenario: Name heading level

- **WHEN** the Default model block is rendered
- **THEN** the selected model name SHALL be exposed as a level-4 heading, below the level-3 "Default model" caption (itself below the level-2 "Configuration" heading)
- **AND** no "Featured" chip SHALL be rendered, even for a featured deployment

### Requirement: Selected-model card content

The selected-model card SHALL show, in reading order:

- the model icon,
- an uppercase accent label, always `Model`, since the picker offers only models,
- the model's localized display name,
- the version as plain text.

The card SHALL NOT contain an inline version selector.

#### Scenario: Model with a version

- **WHEN** the selected deployment has `type: 'model'` and a `version` (e.g. `1.0.3`)
- **THEN** the card SHALL show the entity icon (the image from `iconUrl`, or the initials of the name when absent or broken)
- **AND** a type label from `ApplicationEditorI18nKeys.OrchestratorModel` ("Model"), displayed uppercase in the model entity colour (`text-blue`)
- **AND** the localized name (e.g. "Google Gemini 3.5 Flash Lite")
- **AND** the version `1.0.3` as secondary text next to the name, with no dropdown control

#### Scenario: Deployment without a version

- **WHEN** the selected deployment has no `version`
- **THEN** no version text SHALL be rendered and the name SHALL take the remaining width, truncating with an ellipsis when too long

#### Scenario: Multiple versions available

- **WHEN** the selected model's entity has several versions
- **THEN** the card SHALL show only the selected version as text
- **AND** switching to another version SHALL be possible only through the picker popup opened by **Change**

#### Scenario: Selected id is not in the loaded list

- **WHEN** the models have loaded but the `model` value is not among them
- **THEN** the card SHALL show the raw id as the name in secondary text and SHALL omit the type label and version

### Requirement: Initial model for an application without a stored model

When the loaded application has no stored orchestrator model (`application_properties.orchestrator.deployment.deployment_id` is empty or absent), the editor SHALL pre-select the `model` form value in this order:

1. the application type schema default model id (`application_editing`, "Application type schema defaults"), when it is among the loaded deployments and is tool-capable,
2. otherwise the configured default model id, when it is among the loaded deployments,
3. otherwise the first tool-supporting model, in loaded-deployment order,
4. otherwise no model (empty value).

A schema default that is unavailable or not tool-capable SHALL be skipped silently and the order continues; no error is shown for it.

The configured default model id SHALL come only from chat-api's client config: `GET /api/v1/client-config?appId=chat-ui` (`appConfigApi.getClientConfig({ appId: 'chat-ui' })`), field `config.defaultDeploymentId` (`ClientConfigDto.defaultDeploymentId?: string | null`), exposed to the form as `AppSettings.defaultModelId` by `fetchAppSettings` in `src/utils/dial-client.ts`. The SPA SHALL NOT contain a hardcoded deployment id used as a default or fallback.

Example response (relevant part only):

```json
{ "config": { "defaultDeploymentId": "gemini-2.5-flash", "customVariables": {} } }
```

A stored model SHALL never be replaced by the pre-selection. The pre-selected value SHALL become the form's initial value: it SHALL NOT mark the form dirty, and it SHALL be persisted only when the application is saved.

The `model` value is owned by the editor form state (`useQuickApp2Form` in `src/hooks/use-quick-app2-form.ts`). The loaded deployments come from `DataContext`, and the settings come from the editor's app state. The model id lists passed to the form are memoised with `useMemo` in `src/components/QuickApp2Form/QuickApp2Form.tsx`. The pre-selection has no user-visible strings, UI, accessibility or RTL surface of its own.

#### Scenario: Schema default is available

- **WHEN** the application has no stored model
- **AND** the schema default is `model-4` and client config returns `defaultDeploymentId: "model-2"`
- **AND** `model-4` is loaded and tool-capable
- **THEN** the `model` form value SHALL be `model-4`

#### Scenario: Schema default is unusable

- **WHEN** the application has no stored model
- **AND** the schema default is `model-4`, which is not loaded or does not support tools
- **AND** client config returns `defaultDeploymentId: "model-2"` and `model-2` is loaded
- **THEN** the `model` form value SHALL be `model-2`

#### Scenario: Configured default is available

- **WHEN** the application has no stored model
- **AND** there is no usable schema default
- **AND** client config returns `defaultDeploymentId: "model-2"`
- **AND** the loaded deployments include `model-2`
- **THEN** the `model` form value SHALL be `model-2`

#### Scenario: Configured default is not set

- **WHEN** the application has no stored model
- **AND** there is no usable schema default
- **AND** client config returns no `defaultDeploymentId` (absent or `null`), or the client-config request fails
- **AND** the loaded deployments include a deployment with id `gpt-4o` and the tool-supporting models `model-1` and `gpt-4o`, in that order
- **THEN** the `model` form value SHALL be `model-1`

#### Scenario: Configured default is not among the loaded deployments

- **WHEN** the application has no stored model
- **AND** there is no usable schema default
- **AND** client config returns `defaultDeploymentId: "missing-model"`
- **AND** `missing-model` is not among the loaded deployments
- **AND** `model-1` is the first tool-supporting model
- **THEN** the `model` form value SHALL be `model-1`

#### Scenario: No usable model

- **WHEN** the application has no stored model
- **AND** there is no usable schema default, no usable configured default and no tool-supporting model
- **THEN** the `model` form value SHALL stay empty
- **AND** the existing model validation error SHALL be shown on the Default model block

#### Scenario: Stored model is kept

- **WHEN** the application has a stored model `model-3`
- **AND** the schema default is `model-4` and client config returns `defaultDeploymentId: "model-2"`
- **THEN** the `model` form value SHALL be `model-3`

### Requirement: Default model loading and error states

The Default model block SHALL keep explicit loading and validation-error states. The `model`
field's validation messages SHALL be `ApplicationEditorI18nKeys` members, translated where the
card renders them:

- `OrchestratorModelUnavailable` (`applicationEditor.orchestrator.modelUnavailable`, "Not
  available agent selected. Please, change the agent to proceed") when the model is not among
  the available models;
- `OrchestratorModelToolsUnsupported` (`applicationEditor.orchestrator.modelToolsUnsupported`,
  "Selected model does not support tools") when it does not support tools.

A manual save blocked by these errors SHALL send the same translated text in SaveError
(`application_editing`, "Save trigger gating").

#### Scenario: Models still loading

- **WHEN** the `DataContext` status is `idle` or `loading` and the selected model is not yet known
- **THEN** the card SHALL show a circular skeleton in place of the icon and a text skeleton in place of the label, name and version
- **AND** the **Change** button SHALL be disabled

#### Scenario: Validation error on model

- **WHEN** the `model` field has the `OrchestratorModelToolsUnsupported` validation error
- **THEN** the card SHALL render with the error border colour
- **AND** the translation of `OrchestratorModelToolsUnsupported` ("Selected model does not support
  tools") SHALL be shown below the card, not the key

### Requirement: Default model block direction support

The Default model block SHALL follow the document direction.

#### Scenario: Right-to-left document

- **WHEN** the document direction is `rtl` (as when an RTL locale is active — none ships yet, see `i18n`)
- **THEN** the heading SHALL be at the start (right) and the **Change** button at the end (left) of the header row
- **AND** within the card the icon SHALL be at the start side, with the label, name and version following it
- **AND** the pencil icon SHALL NOT be mirrored

### Requirement: Shared configuration section header

The app SHALL provide a reusable, non-collapsible configuration section component for Configuration-column blocks. It SHALL render:

- a caption heading,
- an optional end-aligned action,
- an optional secondary description below the header,
- its content below that.

It SHALL expose no `aria-expanded` state.

#### Scenario: Section with action and description

- **WHEN** the section is rendered with a title, an action element, and a description
- **THEN** the title SHALL be a heading element labelling the `section`
- **AND** the action SHALL be placed at the end side of the heading row and remain keyboard reachable
- **AND** the description SHALL be rendered as secondary text below the heading row

#### Scenario: Section without optional parts

- **WHEN** the section is rendered with only a title and content
- **THEN** no empty action container or description element SHALL be rendered

### Requirement: Model picker scroll to top

The model picker SHALL offer the "Scroll to top" control of `@epam/ai-dial-catalog`'s picker
(`CatalogPickerModal`) once its list rows are scrolled down by at least the list's visible height. The control
sits over the list's bottom inline-end corner, and SHALL NOT be shown while the list is closer to
its top than that, or while the loading, error or empty state replaces the list. Activating it SHALL
return the list to its first row and move focus to the popup's search field.

The control's accessible name and tooltip SHALL be `CatalogI18nKeys.ScrollToTop` ("Scroll to
top"), passed as `labels.scrollToTop` by `useCatalogPickerSharedProps`
(`src/hooks/use-catalog-picker-shared-props.ts`).

#### Scenario: Control appears after one screen

- **GIVEN** the model picker is open with more rows than fit in the list
- **WHEN** the user scrolls the list down by less than its visible height
- **THEN** no "Scroll to top" control SHALL be shown
- **WHEN** the user scrolls further, to at least its visible height
- **THEN** the "Scroll to top" control SHALL appear at the list's bottom inline-end corner

#### Scenario: Back to the top and search

- **GIVEN** the "Scroll to top" control is shown
- **WHEN** the user activates it
- **THEN** the list SHALL scroll back to its first row
- **AND** focus SHALL move to the search field

#### Scenario: Translated name

- **WHEN** the control is shown
- **THEN** its accessible name SHALL be the `catalog.scrollToTop` string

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

