# Design

## Context

See [proposal.md](proposal.md) - Why/What Changes for the motivation and the backend
["Orchestrator Model Selection"](/Users/marharytabuikevich/Downloads/orchestrator_model_selection.md)
design this mirrors. Relevant current state:

- `DefaultModelBlock` (`src/components/Orchestrator/DefaultModelBlock/DefaultModelBlock.tsx`)
  renders a `FormSection` (Caption variant) with a **Change** action that lazily opens
  `ModelCatalogModal` (`src/components/Orchestrator/ModelCatalogModal/ModelCatalogModal.tsx`),
  a single-selection `@epam/ai-dial-catalog` `CatalogPickerModal` filtered to tool-supporting,
  non-hidden-folder models via `mapModelToCatalogItem`.
- The Skills row already does, end to end, what the Model options row needs: `AddOnRow`
  (header + Add + `FormSection`) → `SkillsList` (`AddOnListItem` rows with remove, via
  `useListRemoveFocus`) → `AddSkillsModal`, a multi-select `AddOnCatalogModal` with
  `attachedIds`/checkboxes. `AddOnCatalogModal`'s `type: CatalogEntityType` is not
  skill-specific (`CatalogEntityType.Model` exists in `@epam/ai-dial-chat-shared`), so the same
  component serves the model-options picker.
- The manifest shape (`QuickApp2Config.orchestrator`, `src/types/quick-apps.ts:121-135`) has only
  `deployment: { deployment_id, parameters? }` today. `getQuickApp2FormData`
  (`src/form/quick-app-form-data.ts:85-134`) reads it into `model`/`temperature`;
  `buildQuickApp2Config` (`src/form/build-quick-app-config.ts:65-163`) writes it back, merging in
  `extraOrchestrator` (the `extraConfig` passthrough of unknown JSON-editor leaves) so a
  hand-authored extra field on `deployment` survives a form-only save.
- Zod validation for `model` lives in `QuickApp2Schema`'s `superRefine`
  (`src/form/quick-app-form-schema.ts:73-107`), driven by `availableModelIds`/
  `toolSupportingModelIds` computed in `QuickApp2Form.tsx` from `DataContext`.
- Status badges for an attached-but-now-invalid add-on (`getSkillStatus`,
  `getEntityStatusMessage`, `src/utils/get-entity-status.ts`) are non-blocking and already i18n'd
  via `AddOnsUnavailableRemovalRequired` with a per-type entity label.

## Goals / Non-Goals

**Goals:**

- Let an author attach additional orchestrator deployments to a Quick App, using the same
  catalog data, filtering, and visual language the Default model block and Skills row already
  use, so the new UI looks and behaves like it was always part of the editor.
- Keep every existing single-model app's saved manifest, and the Default model block's own
  behavior, byte-for-byte and pixel-for-pixel unchanged.
- Produce a manifest shape (`orchestrator.deployments`) the backend design can read once it
  ships, without waiting on it: this change only has to not contradict that design.

**Non-Goals:**

- A dedicated authoring UI for `max_tokens`, `reasoning_effort`, `custom_fields` or
  `display_name` per additional deployment. The backend design treats these as optional per-entry
  data with model-own defaults when omitted; this change only ever writes/preserves them
  opaquely (see "Shared Temperature propagates to every applicable entry" and "Writing
  `orchestrator.deployments` on save" below) and never lets the author set them from this editor.
  **Temperature is the one exception**, because it is already a first-class, UI-editable
  deployment parameter today (`AdvancedSettingsValues.temperature`) — see the dedicated decision
  below for why it must propagate rather than stay default-only. A follow-up change can add a
  details popup for the other parameters once an author actually asks for it; building it
  speculatively now would guess at a UI the backend's own open questions (Chat contract, schema
  shape) haven't settled.
- Anything about how DIAL Chat renders or sends the model picker to the orchestrator at request
  time (`/configuration`, `custom_fields.configuration`). That is entirely backend + Chat work
  tracked by the linked issues; this change only authors the manifest.
- Reusing `AddOnDetailsPopup` or any "view details" affordance for a model-options row. The
  screenshot shows plain icon+name rows with no such affordance, and there is no existing model
  details view to reuse the way `SkillDetailsPopup` exists for skills. Rows support remove only.

## Decisions

### Form field shape: `modelOptions: string[]`, not a richer entry type

Mirrors `agentSkills: string[]` rather than `addOns: AddOnEntry[]` (which carries per-entry tool
config). Since this change carries no per-entry parameters (see Non-Goals), a plain id list is
the smallest state that round-trips what the UI needs: the picker's checked set, the list's
render order, and the disjointness check against `model`. If per-entry parameters are added
later, the field can grow into `AddOnEntry`-shaped objects the same way `addOns` already does,
without a form-shape migration for apps saved in between (`modelOptions: string[]` remains a
valid prefix of that richer shape via a lift to `{id}[]`).

### Reuse `AddOnCatalogModal` for the multi-select, not a new multi-select variant of `CatalogPickerModal`

Alternatives considered:

1. **Add a `selectionMode` prop to `ModelCatalogModal`/`CatalogPickerModal`** — rejected: that
   modal is shared by the Default model block, which must stay single-select; branching its
   internals on a mode prop duplicates what `AddOnCatalogModal` already is, for no reuse benefit
   inside this codebase (it is a different component in the library, not an internal fork of the
   same one).
2. **Reuse `AddOnCatalogModal` with `type: CatalogEntityType.Model`** (chosen) — this is exactly
   the pattern `AddSkillsModal` already is for skills; `AddOnCatalogModalProps.type` is generic
   over `CatalogEntityType`, and `CatalogEntityType.Model` exists. Same `mapModelToCatalogItem`
   mapper, same loading/error state hook (`useCatalogPickerSharedProps`), same filter
   (`m.type === DialEntityType.Model && !!m.features?.tools && !isHiddenDialFolderId(m.id)`)
   `ModelCatalogModal` already applies — only the modal component and the `attachedIds`/`onConfirm`
   contract (list of ids, not one id) differ from `ModelCatalogModal`.
3. **A single modal for both single- and multi-select Default/Options flows** — rejected: the
   Default model block's single-selection behavior (pre-highlight, replace-on-Add) is covered by
   an existing, tested spec (`orchestrator_model-selection` "Model picker single selection") that
   this change must not touch; collapsing both into one component risks regressing it for no
   requirement that asks for it.

New component: `AddModelOptionsModal` (`src/components/Orchestrator/AddModelOptionsModal/`),
structurally parallel to `AddSkillsModal`, filtering out the current `model` id from `items`
before passing them to `AddOnCatalogModal` (the disjointness rule from the spec).

### New components mirror the Skills row's file layout exactly

- `ModelOptionsSection` (`src/components/Orchestrator/ModelOptionsSection/`) — parallels
  `AgentSkillsFormSection`: owns the Add-popup's open/close state, renders `AddOnRow`-equivalent
  header... but see below on header styling — and lazily imports the list and the modal so the
  catalog bundle (ag-grid) still only loads on first open, same comment as the existing lazy
  imports explain.
- `ModelOptionsList` (`src/components/Orchestrator/ModelOptionsList/`) — parallels `SkillsList`:
  renders `AddOnListItem` rows from `modelsMap`, handles remove + focus
  (`useListRemoveFocus`), and the unavailable-status badge (new `getModelOptionStatus` util,
  see below).
- `AddModelOptionsModal` (`src/components/Orchestrator/AddModelOptionsModal/`) — parallels
  `AddSkillsModal`, described above.

These live under `src/components/Orchestrator/` (not `src/components/AddOns/` or
`src/components/Skills/`) because they are orchestrator-model concepts, matching where
`DefaultModelBlock`/`ModelCatalogModal` already live, not add-on/toolset concepts.

### Header uses `FormSection`/`Caption`, not `AddOnRow`

`AddOnRow` (used by Skills) wraps `FormSection` without the Caption variant, rendering a
title-case heading. The attached screenshot shows "MODEL OPTIONS" in the same small-caps
secondary-color caption style as "DEFAULT MODEL" (`DefaultModelBlock.tsx:76-79`:
`variant={FormSectionVariant.Caption}`, `titleClassName="text-secondary"`), with no divider
between the two blocks, unlike the heavier divider before "SETTINGS". So `ModelOptionsSection`
calls `FormSection` directly with the same `variant`/`titleClassName`/action layout
`DefaultModelBlock` uses, rather than going through `AddOnRow` — `AddOnRow` stays as the
Skills-only convenience wrapper it is; introducing a variant prop on it only to flip one visual
trait for one caller is not simpler than calling `FormSection` directly, which is already the
primitive both wrappers sit on.

### Always render the block, not hidden-until-first-use

Matches the Skills row's established `isEmpty ? emptyDescription : undefined` pattern
(`AddOnRow.tsx:47`) rather than introducing a new "hidden section" pattern nothing else in this
column uses. A new i18n string, `OrchestratorModelOptionsDescription`, fills that slot; exact
copy is an i18n/copy decision, not a spec-level one.

### Disjointness is enforced going both directions, each in its minimal spot

- Options → Default direction: the picker simply filters the current `model` id out of its
  `items` before rendering (one `.filter` in `AddModelOptionsModal`, no new validation path).
- Default → Options direction: when `DefaultModelBlock`'s `onChange` fires with a ply that is
  currently in `modelOptions`, `QuickApp2Form.tsx`'s handler (today a plain
  `(value) => setField('model', value)`) also drops that id from `modelOptions` in the same
  state update — a two-line change next to where `onModelChange`/`onModelOptionsChange` are
  wired, not a new cross-field effect/subscription.
- The duplicate-id zod check (`OrchestratorModelOptionsDuplicate`) is the backstop for the one
  path neither of the above covers: the JSON editor, which bypasses both pickers entirely. This
  keeps the UI-level invariant cheap (two small, local changes) while still making an invalid
  manifest unsavable regardless of how it was produced, consistent with how `model`'s own
  `OrchestratorModelUnavailable`/`OrchestratorModelToolsUnsupported` checks already guard against
  JSON-editor-introduced invalid values.

### Reading/writing `orchestrator.deployments`: isolate it in the existing read/build functions

- `getQuickApp2FormData`: add a small `resolveModelAndOptions(appProperties)` helper (in
  `quick-app-form-data.ts`, next to `resolveDefaultModelId`) that returns `{model, modelOptions}`
  by preferring `deployments` over `deployment` per the spec's "Reading `orchestrator.deployments`
  on load" requirement, then falls through to today's `resolveDefaultModelId(... deployment_id
  ...)` call when `deployments` is absent. `resolveDefaultModelId`'s own pre-selection logic
  (schema default → configured default → first tool-supporting → none) is untouched and only
  runs in the no-stored-model path, exactly as today.
- `buildQuickApp2Config`: branch once, right where `extraOrchestrator?.deployment` is spread
  today. When `data.modelOptions` is empty, keep today's `deployment` block completely unchanged
  (same object shape, same `getDeploymentParameters` call). When non-empty, build a `deployments`
  array instead: the default entry first, built the same way `deployment` is built today (so
  `getDeploymentParameters`/temperature handling is shared, not duplicated), then one entry per
  `modelOptions` id, each built against `extraOrchestrator?.deployments` (keyed by
  `deployment_id`) by the new per-entry temperature rule below, which also preserves any other
  hand-authored field on that entry untouched. `extraOrchestrator?.deployment` is dropped in this
  branch (never emit both keys).
- `QuickApp2Config['orchestrator']` (`src/types/quick-apps.ts:121-135`) gets `deployments?:
  Array<{deployment_id: string; default?: boolean; display_name?: string; parameters?: Record<string,
  unknown>}>` alongside the existing `deployment`. This app writes `deployment_id`/`default`
  structurally and `parameters.temperature` per the rule below; `display_name` and every other
  `parameters` key are carried opaquely (typed `unknown`), since this editor has no UI that
  interprets them.

### Shared Temperature propagates to every applicable entry, hand-authored overrides survive

The Advanced Settings Temperature slider is, today, a single value bound one-to-one to the
default deployment's `parameters.temperature`. With several deployments, that one slider cannot
also be a dedicated per-entry control — but the user's explicit requirement is that it still
drives *every* applicable entry, while a value an author already set differently for one entry
through the JSON editor must not be silently overwritten by the next form-only save. Both hold
under one small rule, evaluated per additional entry at save time against that entry's model and
its *originally loaded* `parameters.temperature` (the `extraOrchestrator` snapshot captured at
form-open, not live form state — nothing else in this form tracks "was this touched by hand"):

| Entry's model, as loaded                    | Entry already had an explicit loaded `temperature` | Result |
|----------------------------------------------|------------------------------------------------------|--------|
| Supports temperature                          | Yes                                                    | keep the loaded value untouched |
| Supports temperature                          | No                                                      | write the shared slider's current value |
| Loaded, does not support temperature          | either                                                 | no `temperature` key (same safety rule `getDeploymentParameters` already applies to the default entry, so a parameter never reaches a model that would 400 on it) |
| Not loaded yet (unknown)                      | Yes                                                    | keep the loaded value untouched (can't disprove it) |
| Not loaded yet (unknown)                      | No                                                      | no `temperature` key (can't justify inventing one) |

This is the minimal extension of the existing `getDeploymentParameters` helper: add a `forceSync:
boolean` parameter, `true` for the default entry (today's unconditional-overwrite behavior,
unchanged — the slider *is* that entry's own control, there is no "hand-authored differently"
case for it within one session) and `false` for additional entries (the table above). Every other
stored parameter on an entry (e.g. a hand-authored `max_tokens`) is untouched either way; only the
`temperature` key is ever computed instead of passed through, exactly like the default entry
today.

`isTemperatureAvailable` (`ModelConfigurationSection.tsx`), which currently gates the slider's
visibility purely on the default model, must become "true if the default model or any loaded
additional model supports temperature" — otherwise the slider could be hidden precisely when it
is still relevant to an additional entry, and the author would have no way to drive the one
control this rule depends on.



### Status badge: generalize `getSkillStatus`'s shape, don't special-case models

New `getModelOptionStatus(model: DialAIEntityModel | undefined, isCatalogReady: boolean,
isToolSupporting: boolean): EntityStatus` in `get-entity-status.ts`, returning
`isNotFoundInCatalog: true` (reusing the existing field/message, not a new status kind) when
either the model isn't loaded or `isToolSupporting` is false once the catalog is ready — same
shape as `getSkillStatus`, same message (`AddOnsUnavailableRemovalRequired`), entity label
`ApplicationEditorI18nKeys.OrchestratorModel` ("Model") reused rather than a new
`AddOnsEntityTypeModel` key, since "Model" is already the exact string the Default model card
uses for the same entity type.

## Risks / Trade-offs

- **[Risk] Backend support for `orchestrator.deployments` is still a draft design with open
  questions (Chat contract, schema shape) — shipping this editor feature ahead of it means an
  app authored with Model options runs on its default model only until the backend ships.** →
  Mitigation: this is a safe degradation, not a broken one (identical to how hand-authoring
  `deployments` via today's JSON editor already behaves — nothing new is unsafe). Flagged in the
  proposal's Impact section for a product call on sequencing with `epam/ai-dial-quickapps-backend#759`;
  does not block writing a correct editor feature now.
- **[Risk] Silently dropping a stale `modelOptions` id's hand-authored `display_name`/other
  `parameters` on save if the preservation keying (by `deployment_id`) is implemented loosely.**
  → Mitigation: spec scenario "Hand-authored entry fields survive an unrelated save" makes this
  an explicit, testable requirement, not an incidental behavior.
- **[Risk] The temperature forceSync/preserve rule (previous decision) depends on correctly
  distinguishing "no explicit loaded temperature" from "explicit loaded temperature that happens
  to equal the shared slider's value" — getting this wrong in either direction either clobbers a
  deliberate per-entry override or stops the shared slider from ever reaching a newly added
  entry.** → Mitigation: the rule keys only on presence (`'temperature' in parameters`), never on
  value comparison, specifically to avoid the comparison trap (see design decision table); the
  spec requirement "Shared temperature propagates to applicable deployments" has a dedicated
  scenario per table row.
- **[Trade-off] No authoring UI in this change for `max_tokens`/`reasoning_effort`/
  `custom_fields`/`display_name` per additional model (Non-Goals) means an author who needs one
  of those for a non-default entry must still use the JSON editor.** → Acceptable for this
  change: neither the user's request nor the screenshot asked for that UI, and the backend design
  itself treats `reasoning_effort` as a later, still-open-ended concern
  (`epam/ai-dial-quickapps-backend#573`). Temperature specifically does not have this limitation
  (see dedicated decision above).
- **[Trade-off] `getModelOptionStatus` duplicates `getSkillStatus`'s two-branch shape instead of
  a single generic `getUnavailableStatus(isFound, isUsable)` helper.** → Accepted: the existing
  file already has `getEntityStatus`/`getSkillStatus` as separate, small, type-specific functions
  rather than one parameterized helper; matching that existing pattern is more consistent than
  introducing a new abstraction for a third call site.

## Accessibility and RTL

- `ModelOptionsSection`'s header, `ModelOptionsList`'s rows (`AddOnListItem`), and
  `AddModelOptionsModal` (`AddOnCatalogModal`) are all existing kit components already exercised
  by the Default model block and the Skills row, so keyboard operation (Tab order, Enter/Space
  activation, grid navigation in the picker) and RTL mirroring (logical start/end placement, no
  icon mirroring for non-directional icons) come for free from those components — no new
  interaction pattern is introduced. The only net-new piece is the row-remove focus handoff,
  which reuses `useListRemoveFocus` verbatim.
- One new keyboard/RTL-relevant detail: the Add models picker's checkbox column follows
  `AddOnCatalogModal`'s own existing RTL behavior (already correct for Skills), not something
  this change implements itself.

## Migration Plan

No migration: purely additive, backward-compatible (see proposal.md - Impact). Deploy as a
normal frontend release. Rollback is a plain revert of the editor change; no stored-manifest
shape requires reverting, since `orchestrator.deployments` is only ever written when an author
has actually used the new UI, and an app with no `modelOptions` keeps writing `deployment`
exactly as every current app already does.
