# toolsets_selection Specification

## Purpose

Defines how the Quick App editor lists, inspects, signs into, removes and picks toolsets in the Toolsets row of the Add-ons card: the attached toolsets list (with the logged-out badge and a hover remove button), the toolset details popup (About, Overview and Tools tabs, Log in / Log out, and a Delete that detaches the toolset from the app only), and the Add toolset popup (catalog list with search, From filter, sort and multi-selection confirmed with Add). The toolsets are the toolset entries of the editor's `addOns` form value (owned by `useQuickApp2Form`), which it shares with `agents_selection`; toolset data comes from `DataContext`, and the popups keep their own UI state locally.

## Requirements

### Requirement: Toolset entries of the add-ons value

The Toolsets row SHALL show and edit only the toolset entries of the `addOns` form value (owned by `useQuickApp2Form`). An entry is a toolset entry when any of these holds:

- its entity in `DataContext.toolsetsMap` has `type: 'toolset'`, or it resolves to a toolset through the display-name index used today (`AgentsAndToolsetsField.tsx:55-61`);
- it has no entity and its id is a `toolsets/…` id (`isToolsetId`);
- it has no entity, no `deployment_id`, and is not a dial-deployment tool (an inline toolset config saved through the JSON editor).

- its entity is an application with no chat interface (`DataContext.mcpAgents`), as in DIAL Chat's catalog, where MCP-only applications are toolsets;
- its entity is an MCP-capable application whose saved `transport` is `mcp` (a missing transport reads as `DEFAULT_AGENT_TRANSPORT`, `mcp`). An MCP-capable application saved with `chat-completion` is an agent entry.

An MCP-capable application added from the Add toolset popup SHALL be saved with `transport: "mcp"`; one added from the Add agent popup SHALL be saved with `transport: "chat-completion"` (MCP-only applications always `mcp`).

Every other entry belongs to the Agents row (`agents_selection`). The classification SHALL be the pure util `getAddOnKind` (`src/utils/get-add-on-kind.ts`), which returns the string enum `AddOnKind` (`Toolset`, `Agent`) from `src/types/add-on-kind.ts`.

Each edit made from the Toolsets row SHALL change only toolset entries. Agent entries SHALL keep their values and their positions in the array. The form value's shape, the `tool_sets` save mapping (`buildQuickApp2Config`) and the per-entry tool data SHALL NOT change.

#### Scenario: Mixed value is partitioned

- **WHEN** `addOns` holds `toolsets/public/figma` (a toolset), `applications/public/research-agent` (an application) and `gpt-4o` (a model), in that order
- **THEN** the Toolsets row SHALL list only Figma
- **AND** the Agents row SHALL list the research agent and the model

#### Scenario: Inline toolset without a deployment id

- **WHEN** the saved `tool_sets` contains an MCP toolset config with `name: "jira"` and no `deployment_id`, and no catalog toolset has that display name
- **THEN** it SHALL be listed in the Toolsets row as "jira"
- **AND** saving without changes SHALL write the same inline config back to `tool_sets`

#### Scenario: Editing toolsets leaves agents untouched

- **WHEN** `addOns` is `[A1, T1, A2, T2]` (agents `A*`, toolsets `T*`) and the user removes `T1` from the Toolsets row
- **THEN** `addOns` SHALL become `[A1, A2, T2]`, and `A1` and `A2` SHALL keep their tool data (for example a configured `transport`)

### Requirement: Attached toolsets list (editable)

The Toolsets row of the Add-ons card SHALL list the attached toolsets in `addOns` order. Each item SHALL show:

- the avatar: `DeploymentIcon` from `@epam/ai-dial-chat-shared` with the toolset's `iconUrl`, falling back to the name's initials;
- the name: `getLocalizedText(name, language)`, falling back to the id's last segment without version;
- the version as secondary text, only when one is known.

**Logged-out badge.** When the toolset needs authentication (`authSettings.authenticationType` is not `NONE`) and its applicable credentials are signed out, the avatar SHALL carry the catalog `CredentialsBadge` from `@epam/ai-dial-catalog`, drawn by the row item from `mapToolsetBadgeCredentials` in `src/utils/map-toolset-to-catalog-item.ts`. Public toolsets use USER credentials, with GLOBAL credentials also considered so signed-in organization credentials suppress the badge. Private toolsets use GLOBAL credentials; a USER-level sign-in SHALL NOT suppress the badge. The row mapper SHALL therefore omit `userStatus` for private toolsets, because the catalog badge hides itself when any supplied level is signed in. The full `mapToolsetCredentials` mapping SHALL continue to pass both `userStatus` and `globalStatus` to catalog cards and details when chat-api reported them, so a public toolset signed in only at the organization level can show the "using organization credentials" banner with the personal Log in option. Its label SHALL be `CatalogI18nKeys.CredentialsBadgeLoggedOut` ("Authorize to use this toolset."). The avatar and badge are hidden from assistive technology; the logged-out state is announced through the status line.

**Status line.** Below the name, the item SHALL show the status text from `getEntityStatusMessage` (read-only wording) when the toolset is logged out or is not found in the catalog. `getEntityStatusMessage` SHALL return the text together with an `EntityStatusSeverity` (string enum in `src/types/entity-status.ts`: `Info = 'info'`, `Error = 'error'`):

- **Not found in the catalog** (`ApplicationEditorI18nKeys.AddOnsUnavailableRemovalRequired` with `entityType` = `ApplicationEditorI18nKeys.AddOnsEntityTypeToolset`, "The toolset is not available and needs to be removed."): severity `Error`. The item SHALL render the text with the ui-kit 2.0 `ErrorText` (`dial-tiny-text`, `text-error`).
- **Logged out** (`ApplicationEditorI18nKeys.AddOnsLoggedOutToolset`): severity `Info`. The item SHALL render the text with the ui-kit 2.0 `CaptionText` in its default description variant (`dial-tiny-text`, `text-secondary`), unchanged from today.

The not-found status SHALL be shown only while `DataContext.status` is `LoadStatus.Ready`. While the status is `Idle`, `Loading` or `Error`, an id that is missing from `toolsetsMap` SHALL show no status line, because a missing entry then does not mean the toolset is unavailable.

The status line SHALL keep its `id` and stay the details button's `aria-describedby` target, whatever the severity, and SHALL keep truncating to one line. It SHALL NOT be a live region: it describes the item and is not announced. The text states the problem itself, so colour is not the only cue. RTL impact: none, since the line uses no directional classes.

**Details button.** Each item SHALL hold a button named by the item's name followed by its version when one is known (e.g. "Figma 1.0.0"), taken from the visible name and version (`aria-labelledby`), as in the catalog's `AddOnListItem` and ai-dial-chat. It SHALL NOT be named with a separate translated template. Activating it SHALL open the toolset details popup.

**Remove button.** Each item SHALL also hold a remove button at its end: a ui-kit ghost icon button with a trash icon, named by `ApplicationEditorI18nKeys.AddOnsRemove` with `{{name}}`. It SHALL be visible only while the item is hovered or holds keyboard focus (`:focus-visible`), and SHALL stay in the tab order. Focus that returns to the item after a popup is closed with the mouse SHALL NOT reveal it. Activating it SHALL remove that id from `addOns` without opening the popup, and SHALL move focus to the first remaining item's details button in the row when focus was left on the page body. Focus the user has already moved elsewhere SHALL stay where it is. When the last item is removed, no item remains and focus SHALL NOT be moved by the row.

**Not rendered.** Items SHALL NOT render a chip box, a tooltip or a configure (gear) button.

**Data.** The list SHALL be read from `DataContext` (including its `status`) and SHALL make no chat-api request of its own. The item component SHALL be `@epam/ai-dial-catalog`'s `AddOnListItem`, shared with the Skills and Agents rows; the app SHALL NOT keep a row component of its own. The severity SHALL be expressed by the text component the row passes as the item's `description`: the ui-kit 2.0 `ErrorText` for `Error`, `CaptionText` for `Info`. The refocus after a removal SHALL come from the catalog's `useListRemoveFocus`, given the number of listed items, with its ref on the row's `<ul>`. The open popup id SHALL be local `useState` in the list component. No new context SHALL be introduced.

#### Scenario: Toolsets are listed

- **WHEN** an application loads with toolsets Figma (version `1.0.0`, signed out, OAuth) and Jira (no auth)
- **THEN** the Toolsets row SHALL show Figma with "1.0.0" and the logged-out badge, and Jira without a badge
- **AND** each item SHALL have a "Remove <name>" button that is hidden until the item is hovered or focused

#### Scenario: Toolset missing from the catalog

- **WHEN** `DataContext.status` is `Ready` and an attached id `toolsets/public/old-tool` is not in `toolsetsMap`
- **THEN** its item SHALL show "old-tool" and, under it, "The toolset is not available and needs to be removed." rendered as `ErrorText` (class `text-error`)
- **AND** the item's details button SHALL have that text as its accessible description
- **AND** activating it SHALL open the details popup in its unavailable state

#### Scenario: Logged-out status stays neutral

- **WHEN** an attached OAuth toolset is in `toolsetsMap` with `authStatus` other than `SIGNED_IN`
- **THEN** its status line SHALL read `ApplicationEditorI18nKeys.AddOnsLoggedOutToolset` ("Logged out toolset.") with class `text-secondary`, and SHALL NOT have class `text-error`

#### Scenario: Private USER sign-in does not hide the GLOBAL logged-out badge

- **WHEN** an attached private OAuth toolset has `authSettings.authStatus: SIGNED_OUT`, `globalStatus: SIGNED_OUT` and `userStatus: SIGNED_IN`
- **THEN** its row SHALL show both the logged-out badge and the "Logged out toolset." status line, because private toolsets authenticate at GLOBAL level

#### Scenario: No unavailable status before the catalog has loaded

- **WHEN** `DataContext.status` is `Idle` or `Loading` and an attached id `toolsets/public/figma` is not yet in `toolsetsMap`
- **THEN** its item SHALL be listed with the fallback name "figma" and SHALL show no status line
- **AND** once the status becomes `Ready` with Figma in `toolsetsMap`, it SHALL still show no unavailable status

#### Scenario: No unavailable status after a failed catalog load

- **WHEN** `DataContext.status` is `Error` and `toolsetsMap` is empty
- **THEN** no item in the Toolsets row SHALL show the unavailable status

#### Scenario: Remove button hides after the details popup is closed with the mouse

- **WHEN** the user clicks an attached toolset to open its details popup, closes the popup with the mouse (header close control or Close) and the pointer is no longer over the item
- **THEN** the item's "Remove <name>" button SHALL be hidden, even though focus returned to the item's details button
- **AND** if the popup is closed with the keyboard, the button SHALL be visible while the details button holds that keyboard focus

#### Scenario: Remove from the row

- **WHEN** an editable application has toolsets `[T1, T2]` and the user activates the trash button of `T1`
- **THEN** `T1` SHALL be removed from `addOns`, the form SHALL become dirty, and focus SHALL move to `T2`'s details button
- **AND** the details popup SHALL NOT open

#### Scenario: Details button is named by the toolset

- **WHEN** the row lists Figma (version `1.0.0`) and Jira (no version)
- **THEN** each item's details button SHALL have the item's name followed by its version as its accessible name, or the name alone when there is no version
- **AND** an attached id missing from the catalog SHALL be named by its fallback name ("old-tool" for `toolsets/public/old-tool`)
- **AND** no button SHALL be named with the removed `ApplicationEditorI18nKeys.AddOnsDetails` template ("<name> details")

### Requirement: Toolset details popup

Activating a Toolsets row item SHALL open a modal dialog (ui-kit `Popup`, `PopupSize.Lg`) for that toolset.

**Header:** the catalog `DetailsHeader` from `@epam/ai-dial-catalog`, as `catalog-entity-details` specifies: the icon, the type caption from `ApplicationEditorI18nKeys.ToolsetsTypeLabel` ("Toolset"), the name and the version, and the folder path; plus a close (×) control labelled by `BasicI18nKeys.CloseDialog`. The popup avatar SHALL NOT carry the logged-out badge; the row item keeps it.

The dialog's accessible name SHALL be the toolset name.

**Credentials action:** the `DetailsHeader` credentials action, shown only in an editable application when the toolset needs authentication:

- OAuth, signed out: **Log in** (`ButtonsI18nKeys.LogIn`); signed in: **Log out** (`ButtonsI18nKeys.LogOut`).
- API key, no key: **API key** (`ToolsetSigninI18nKeys.ApiKeyLabel`); key on file: **Change API key** (`CatalogI18nKeys.CredentialsChangeApiKeyActionLabel`). Both open the catalog personal API-key popover to add or delete the key.

The popup SHALL show no sign-in error line: a failed login or logout leaves the header's Log in / Log out action as the only feedback, as in the catalog.

**Organization credentials banner:** when `item.credentials` is present, the popup SHALL render the catalog `CredentialsBanner` from `@epam/ai-dial-catalog` below the header, in a `px-6` wrapper, exactly as the catalog's own details panel does — driven by `getCredentialsBannerState` from `@epam/ai-dial-catalog/mapping` applied to `item.credentials`. Since `mapToolsetCredentials` never sets `isManageableByAdmin`, the only state this app can reach is `UsingOrgCredentials`: a public toolset whose organization-wide credentials are signed in (`globalStatus: SIGNED_IN`) while the current user is not signed in personally (`userStatus` not `SIGNED_IN`). Its texts come from `useCatalogDetailsLabels`' `tabs.header`:

- `orgFallbackBannerTitle`: `CatalogI18nKeys.CredentialsOrgFallbackBannerOAuthTitle` ("You are currently using organization credentials to access this toolset.") for OAuth, `CredentialsOrgFallbackBannerApiKeyTitle` ("You are currently using organization API key to access this toolset.") for API key.
- `orgFallbackBannerDescription`: `CredentialsOrgFallbackBannerOAuthDescription` ("Login using personal account to have access to your data.") for OAuth, `CredentialsOrgFallbackBannerApiKeyDescription` ("Configure your personal API key to have access to your data.") for API key.

In every other case (not public, not signed in anywhere, or already signed in personally) the popup SHALL show no status banner: the logged-out state is the header's Log in action, as in the catalog.

**Tabs:** the catalog's details tabs and content, as defined by `catalog-entity-details`, for a catalog `CatalogItem` of type `Toolset`:

- About (listing description and topics);
- Overview, with the catalog's sections from the deployment details;
- Tools, with the catalog `ToolsTab` listing the allow-listed tools, or every tool the server reports when there is no allow-list.

The popup SHALL open on About. A tab whose data the details lack SHALL NOT be shown.

**Footer:**

- **Delete** (`ButtonsI18nKeys.Delete`, "Delete") at the start edge: a danger, outlined button with a leading trash icon.
- **Close** (`ButtonsI18nKeys.Close`) at the end edge.

`DetailsHeader` SHALL show no other action: no Use in chat, Share, Publish, Edit, Download or Manage menu.

**Entries without a catalog entity.** An attached toolset that is not in `toolsetsMap` SHALL be resolved into exactly one of two cases, by the same rule the Toolsets row uses for its status line:

- **Inline:** its id is not a `toolsets/…` or `applications/…` id and the entry carries its own saved config (a toolset defined in the application's JSON, e.g. a REST API toolset). It is available and working, so the popup SHALL NOT call it unavailable.
- **Not found:** its id is a `toolsets/…` or `applications/…` id that is missing from the catalog once the catalog has loaded. The toolset was deleted or hidden.

For an **Inline** entry the popup SHALL show the entry name as the header name, the "Toolset" caption and the empty-scope folder line, no version and no credentials action. Its only tab SHALL be **Tools**, listing each tool declared in the saved config's `tools` (name, description and input parameters with their JSON type and required flag), shown from the moment the popup opens. No chat-api request SHALL be made. When the config declares no tools, the content SHALL show `ApplicationEditorI18nKeys.ToolsetsInlineNoDetails` ("This toolset is defined in the application's JSON configuration and has no catalog details.") in place of the tabs.

The popup SHALL be loaded with `React.lazy`, because it imports from `@epam/ai-dial-catalog`.

#### Scenario: Popup opens on About

- **WHEN** the user activates the Figma item and its details load
- **THEN** a dialog named "Figma" SHALL be displayed with the "Toolset" caption, "1.0.0", the About, Overview and Tools tabs, About selected, and Delete and Close in the footer

#### Scenario: Close

- **WHEN** the user activates Close or ×, presses Escape, or clicks outside the dialog
- **THEN** the popup SHALL close, `addOns` SHALL be unchanged, and focus SHALL return to the item that opened it

#### Scenario: Toolset unavailable

- **WHEN** the popup opens for an attached `toolsets/public/old-tool` that is not in `toolsetsMap`
- **THEN** the header SHALL show the fallback name, and the content SHALL show `ApplicationEditorI18nKeys.ToolsetsUnavailable` ("This toolset is no longer available") in place of the tabs
- **AND** no chat-api request SHALL be made, no credentials action SHALL be shown, and Delete SHALL still be offered in an editable application

#### Scenario: Inline REST API toolset with tools

- **WHEN** the saved `tool_sets` holds a `rest-api` toolset named "Weather rest-api toolset" with one tool `weather` (description "To get current weather for geo coordinates (lat, lon)", required parameters `latitude` and `longitude`), and the user activates its item
- **THEN** a dialog named "Weather rest-api toolset" SHALL be displayed with a Tools tab listing `weather`, its description, and `latitude` and `longitude` as required numbers
- **AND** the text "This toolset is no longer available" SHALL NOT be shown, no chat-api request SHALL be made, and Delete and Close SHALL be offered

#### Scenario: Inline toolset without tools

- **WHEN** the user activates an attached inline toolset whose saved config has `tools: []`
- **THEN** the content SHALL show the inline-toolset message and no tabs
- **AND** Delete SHALL still detach the entry

#### Scenario: Row and popup agree

- **WHEN** an attached item shows no error status in the Toolsets row because it is an inline toolset
- **THEN** its details popup SHALL NOT show the not-found message

#### Scenario: Organization credentials banner

- **WHEN** the popup opens for a public OAuth toolset whose details carry `credentials: { authenticationType: "OAUTH", isPublic: true, userStatus: "SIGNED_OUT", globalStatus: "SIGNED_IN" }`
- **THEN** the popup SHALL show the "You are currently using organization credentials to access this toolset." banner below the header, alongside the still-available Log in action

#### Scenario: No banner once signed in personally

- **WHEN** the same toolset's `userStatus` becomes `SIGNED_IN`
- **THEN** the banner SHALL NOT be shown

### Requirement: Toolset About and Overview tabs

The toolset's **About**, **Overview** and **Tools** content SHALL be the catalog's, as defined by `catalog-entity-details`:

- **About:** `AboutTab` with the listing `description` and `topics`, shown from the moment the popup opens.
- **Overview:** `OverviewTab` with the sections `mapEntityDetailsToCatalogDetails` builds from `toolsetDetails`. These are Capabilities (from `features`) and Specification: authentication, provider, vendor, license, knowledge cutoff, parameters, hosted by (`owner`) and creation date, each only when present.
- **Tools:** `ToolsTab` with the tool definitions the catalog mapper builds from `allowedTools`, or from `allToolNames` when the allow-list is empty. Above the list, the catalog renders a search field and the number of tools shown. The search filters by tool name or description, ignoring case, and highlights the matching text in the results (rendered by the catalog). When nothing matches, the tab shows a no-results text.

This app SHALL NOT build Overview rows, tool lists or tool filtering of its own. The search query is local state inside the catalog's `ToolsTab`, and no context or hook here owns it. No chat-api request is involved: the tab filters the tools already in the loaded details.

The Tools tab's strings come from `useCatalogDetailsLabels`' `tabs.tools`, memoised on the language with the other labels:

- search placeholder and accessible name: `Search tools...` (`CatalogI18nKeys.DetailsToolsSearchPlaceholder`);
- clear button: `Clear search` (`BasicI18nKeys.ClearSearch`);
- count: `{{count}} tools` (`CatalogI18nKeys.DetailsToolCount`);
- no results: `No results found` (`BasicI18nKeys.NoResults`).

The catalog announces the count in a `role="status"` polite live region, so screen readers hear the result count while typing. The search field takes its accessible name from the placeholder, and its clear button is keyboard-reachable. RTL impact: none for this app. The layout and the field's icon are the catalog's, which uses logical properties, and no directional icon is added.

#### Scenario: Overview from the details

- **WHEN** the details of `toolsets/public/figma` carry `owner: "Figma"`, `catalogProperties.provider: "Figma"` and OAuth authentication
- **THEN** Overview SHALL show a Specification section with Authentication, Provider "Figma" and Hosted by "Figma", labelled with the translated catalog keys

#### Scenario: Tools from the allow-list

- **WHEN** the details carry `allowedTools: ["edit_design"]` and three `allToolNames`
- **THEN** Tools SHALL list only `edit_design`

#### Scenario: Tools count and search

- **WHEN** the user opens the Tools tab of a toolset with 27 tools
- **THEN** a "Search tools..." field and "27 tools" SHALL be shown above the list
- **AND** typing part of a tool's name SHALL narrow the list, and the count, to the matching tools
- **AND** a query that matches no tool SHALL show "No results found" and "0 tools"

#### Scenario: No tools reported

- **WHEN** both tool lists are empty or absent
- **THEN** no Tools tab SHALL be shown

### Requirement: Toolset login from the details popup

The `DetailsHeader` credentials action SHALL start the existing sign-in flows, through `useToolsetCredentials` (`src/hooks/use-toolset-credentials.ts`). The flows themselves SHALL NOT change:

- **OAuth Log in:** post `{ type: REQUEST_TOOLSET_LOGIN, toolsetId }` to the host (`postToHost`). As in the catalog, the action shows no in-progress state for OAuth.
  - On a matching `TOOLSET_LOGIN_RESULT` with `success: true`, the popup SHALL apply it with `DataContext.applyToolsetAuthResult`.
  - On `success: false`, nothing SHALL change: the action stays Log in.
- **OAuth Log out:** the same with `REQUEST_TOOLSET_LOGOUT` / `TOOLSET_LOGOUT_RESULT`, started directly from the action (`onRequestLogout`), with no confirmation step.
- **API key add / delete:** the catalog personal API-key popover calls `toolsetsApi.loginToolset` (with the key) / `logoutToolset`, at the credentials level `USER` for a public toolset and `GLOBAL` otherwise, then `refreshToolsets`. A failed request SHALL leave the status unchanged.

After a successful result, the details popup SHALL stay open. Its header action and the row item's badge SHALL reflect the new status from `DataContext`. Messages from origins outside `allowedOrigins`, and results for other toolset ids, SHALL be ignored.

#### Scenario: OAuth login succeeds

- **WHEN** the user activates Log in for signed-out OAuth toolset Figma and the host replies `TOOLSET_LOGIN_RESULT { toolsetId: "toolsets/public/figma", success: true }`
- **THEN** exactly one `REQUEST_TOOLSET_LOGIN` for that id SHALL have been posted
- **AND** the action SHALL become Log out, and the badge SHALL disappear from the row item

#### Scenario: OAuth login fails

- **WHEN** the host replies with `success: false`
- **THEN** the popup SHALL show no error and the action SHALL stay Log in

#### Scenario: API key toolset

- **WHEN** the user activates API key for a signed-out API-key toolset and adds a key
- **THEN** `POST /api/v1/toolsets/{name}/login` SHALL be called with that key, as today

### Requirement: Remove a toolset from the application

**Delete** in the toolset details popup SHALL remove that id from `addOns` and close the popup. It SHALL NOT call any chat-api toolset mutation.

#### Scenario: Delete detaches the toolset

- **WHEN** an editable application has `[A1, T1, T2]` and the user activates Delete in `T1`'s popup
- **THEN** `addOns` SHALL become `[A1, T2]`, the form SHALL become dirty, and the popup SHALL close
- **AND** no request to `/api/v1/toolsets` SHALL have been made

#### Scenario: Deleting the last toolset

- **WHEN** the user deletes the only attached toolset
- **THEN** the Toolsets row SHALL show its empty-state description again, and the Agents row SHALL be unchanged

### Requirement: Add toolset popup (editable)

The Toolsets row's Add action SHALL open the **Add toolset** popup. It SHALL match the Add skill popup (`skills_catalog` "Add skill popup catalog list", "… search, filter and sort", "… multi-selection", "… loading and error states") with these differences:

- **Rows:** title `ApplicationEditorI18nKeys.ToolsetsAdd` ("Add toolset"); heading `ApplicationEditorI18nKeys.ToolsetsCatalogTitle` ("Toolsets catalog"); search placeholder and name `ApplicationEditorI18nKeys.ToolsetsSearchPlaceholder` ("Search toolsets...").
- **Content:** the rows are `DataContext.toolsets` without hidden-folder ids, mapped by `mapToolsetToCatalogItem`, followed by the applications exposing an MCP interface, as DIAL Chat's catalog lists them under Toolsets (`catalog-interface-classification`): `DataContext.mcpAgents` (MCP-only) and the `DataContext.models` applications that support MCP (chat and MCP) without hidden-folder ids and without the application being edited, mapped by `mapAgentToCatalogItem` with the type `Toolset`. The toolset mapping SHALL carry `credentials`, so `ListView` shows the logged-out badge with the `CatalogI18nKeys.CredentialsBadgeLoggedOut` label. An MCP-only application is a toolset entry (listed in the Toolsets row, whose details popup maps it as an application); an application that also serves chat is saved with `transport: "mcp"` and is listed in the Toolsets row.
- **List:** `ListView` uses `type={CatalogEntityType.Toolset}`, `CatalogSelectionMode.Multiple` and `columnVisibility={{ favorite: () => false }}` (no Favorite column).
- **Checkbox names:** row checkboxes use `ApplicationEditorI18nKeys.AddOnsSelect` ("Select {{name}}") and select-all uses `ApplicationEditorI18nKeys.ToolsetsSelectAll`.
- **States:** the loading label is `ApplicationEditorI18nKeys.ToolsetsLoading`, the error title `ApplicationEditorI18nKeys.ToolsetsLoadError`, and the empty-catalog title `ApplicationEditorI18nKeys.ToolsetsEmpty`.
- **Pre-check:** only the attached toolset ids start checked. An application attached in the Agents row is listed here unchecked, so it never shows as added when it is not a toolset; checking it and confirming moves it to the Toolsets row (its transport becomes `mcp`).
- **Add** SHALL apply `applyCatalogSelection(allIds, checkedIds, listedIds)` (done by `@epam/ai-dial-catalog`'s `AddOnCatalogModal`, which took it over from this app) to the full `addOns` id list:
  - kept entries and every agent entry stay in place, with their tool data;
  - unchecked listed toolsets are removed;
  - newly checked toolsets are appended in check order.

The popup state SHALL be local `useState`, reset on each open. The popup SHALL be loaded with `React.lazy`.

#### Scenario: Popup lists toolsets and MCP agents

- **WHEN** the user activates Add in the Toolsets row and data has loaded
- **THEN** a dialog named "Add toolset" SHALL list toolsets and MCP agents, with no models or non-MCP applications, and with the logged-out badge on signed-out toolsets

#### Scenario: MCP agent found by exact name

- **WHEN** an application exposes both chat and MCP interfaces and the user searches the Add toolset popup for its exact name
- **THEN** it SHALL be listed with the type Toolset

#### Scenario: Confirm keeps agents

- **WHEN** `addOns` is `[A1, T1, T2]`, the user unchecks `T1`, checks `T3`, and activates Add
- **THEN** `addOns` SHALL become `[A1, T2, T3]` and `A1` SHALL keep its tool data

### Requirement: Toolsets accessibility and direction

The Toolsets row, the Add toolset popup and the toolset details popup SHALL be keyboard operable, SHALL expose translated names, and SHALL follow the document direction.

#### Scenario: Keyboard

- **WHEN** the details popup is open
- **THEN** focus SHALL be inside the dialog, and the tabs SHALL follow the ARIA tabs pattern (arrow keys move between the shown tabs)
- **AND** the credentials action, the tab panels, Delete and Close SHALL be reachable with Tab in reading order
- **AND** the badge SHALL expose its label to assistive technology

#### Scenario: Right-to-left document

- **WHEN** the document direction is `rtl` (as when an RTL locale is active — none ships yet, see `i18n`)
- **THEN** row items SHALL run avatar → name → version from right to left, with the trash button at the end (left)
- **AND** the badge SHALL sit at the avatar's bottom-end (bottom-left) corner
- **AND** in the popup Delete SHALL be at the start (right) and Close at the end (left)
- **AND** no icon SHALL be mirrored (avatar, badge, login, trash, search and × are not directional)

#### Scenario: Localization

- **WHEN** any of the three surfaces is rendered in a supported locale
- **THEN** every user-visible string SHALL come from the translation keys named in this spec or in `catalog-entity-details`, and none SHALL be hardcoded

### Requirement: Add toolset popup scroll to top

The Add toolset popup SHALL offer the "Scroll to top" control of `@epam/ai-dial-catalog`'s picker
(`AddOnCatalogModal`) once its list rows are scrolled down by at least the list's visible height. The control
sits over the list's bottom inline-end corner, and SHALL NOT be shown while the list is closer to
its top than that, or while the loading, error or empty state replaces the list. Activating it SHALL
return the list to its first row and move focus to the popup's search field.

The control's accessible name and tooltip SHALL be `CatalogI18nKeys.ScrollToTop` ("Scroll to
top"), passed as `labels.scrollToTop` by `useCatalogPickerSharedProps`
(`src/hooks/use-catalog-picker-shared-props.ts`).

#### Scenario: Control appears after one screen

- **GIVEN** the Add toolset popup is open with more rows than fit in the list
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
