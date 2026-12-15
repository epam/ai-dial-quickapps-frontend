# Proposal

## Why

A Quick App can run on exactly one orchestrator model today (`DefaultModelBlock`,
`orchestrator.deployment` in the manifest). DIAL Chat is adding a model picker to the agent
selector so end users can run an agent with a model of their choice, and the backend design
["Orchestrator Model Selection"](https://github.com/epam/ai-dial-quickapps-backend/issues/759)
(dependency, agreed with [epam/ai-dial-chat#9115](https://github.com/epam/ai-dial-chat/issues/9115))
introduces `orchestrator.deployments` — an author-curated list of deployments with exactly one
flagged `default: true` — to carry that choice in the manifest. The editor has no way to author
that list: an author who wants to offer several models today has to clone the whole app per
model and keep the copies in sync. This change adds that authoring UI.

## What Changes

- A new **Model options** block is added to the Configuration column, directly below the
  existing **Default model** block (`src/components/Orchestrator/DefaultModelBlock/DefaultModelBlock.tsx`),
  inside `ModelConfigurationSection` (`src/components/Orchestrator/ModelConfigurationSection/ModelConfigurationSection.tsx`),
  in the same ungrouped flex column (no divider between the two, matching the attached
  screenshot) and the same small-caps caption header style
  (`FormSection`/`FormSectionVariant.Caption`) `DefaultModelBlock.tsx:76-90` already uses, so the
  two read as one area. It is always rendered — an empty-state description when no additional
  model is attached, exactly the way `AddOnRow` (`src/components/AddOns/AddOnRow/AddOnRow.tsx`)
  already behaves for the Skills row — and lists the additional models an author has attached
  as an icon + name + version row with a remove action, the same visual language `AddOnListItem`
  already gives the Skills row (`src/components/Skills/SkillsList/SkillsList.tsx`).
- An **Add** action on the new block opens a model picker identical in content to the existing
  **Change** picker (`src/components/Orchestrator/ModelCatalogModal/ModelCatalogModal.tsx` —
  same tool-supporting, non-hidden-folder model list, same `mapModelToCatalogItem` rows), but
  with checkbox multi-selection, reusing `@epam/ai-dial-catalog`'s `AddOnCatalogModal` the same
  way `AddSkillsModal` already does for skills. The default model itself cannot also be picked
  as an additional one.
- The editor's form state (`useQuickApp2Form`) gains a `modelOptions: string[]` field: the
  attached additional model ids, disjoint from `model`. On save, `buildQuickApp2Config`
  (`src/form/build-quick-app-config.ts`) writes `orchestrator.deployments` instead of
  `orchestrator.deployment`, only when `modelOptions` is non-empty: the default entry plus one
  entry per additional id. The Advanced Settings **Temperature** control is the one deployment
  parameter already exposed in this form (`AdvancedSettingsValues.temperature`), and it is set
  once in the UI but applies to every entry it is applicable to, exactly like today's single
  `orchestrator.deployment.parameters.temperature` applies to the one model that exists today:
  each additional entry gets the same temperature value the default entry gets, gated by that
  entry's own model supporting temperature (`doesModelAllowTemperature`), independently of the
  default model's support. An id the author has already given a *different* temperature (or any
  other parameter) through the JSON editor keeps that value untouched on every later save from
  the form — the shared control only fills in a value where none was explicitly set; see
  design.md for the exact per-entry rule. A manifest with no additional models keeps writing
  `orchestrator.deployment` exactly as it does today (no behavior change, no new required field).
- `getQuickApp2FormData` (`src/form/quick-app-form-data.ts`) reads `orchestrator.deployments`
  back when present: the `default: true` entry becomes `model`, the rest become `modelOptions`.
  A manifest with only `orchestrator.deployment` is read exactly as today.
- Client-side validation (`src/form/quick-app-form-schema.ts`) rejects an additional id that
  duplicates `model` or another additional id (mirrors the backend's "duplicate deployment id"
  / "ambiguous default" manifest rules, so the editor can never author a manifest the backend
  would reject at load for those reasons) and flags — without blocking save, the same way
  `SkillsList`/`getSkillStatus` already do for an attached skill — an additional model that is
  no longer loaded or no longer tool-capable, reusing the existing
  `AddOnsUnavailableRemovalRequired` message.
- **New i18n strings**: block title/empty description/add tooltip for Model options, and the
  row's remove label, mirroring the Skills row's existing key shapes
  (`applicationEditor.orchestrator.modelOptions*`). No RTL-specific behavior: the block reuses
  `FormSection`/`AddOnListItem`/`AddOnCatalogModal`, which already follow logical
  properties/direction (`orchestrator_model-selection`'s "Default model block direction
  support" requirement covers the sibling block the same components already satisfy).

## Capabilities

### Modified Capabilities

- `orchestrator_model-selection`: adds the Model options block (list + Add + multi-select
  picker), the `modelOptions` form field, the shared-Temperature propagation/preservation rule
  across deployment entries, and the `orchestrator.deployments` read/write rules that extend the
  existing Default model block's single-deployment behavior.

## Impact

- **Code**: `src/components/Orchestrator/` (new `ModelOptionsSection` + `AddModelOptionsModal`
  + `ModelOptionsList` components, alongside the existing `DefaultModelBlock`/`ModelCatalogModal`),
  `src/components/Orchestrator/ModelConfigurationSection/ModelConfigurationSection.tsx`,
  `src/hooks/use-quick-app2-form.ts`, `src/form/quick-app-form-schema.ts`,
  `src/form/quick-app-form-data.ts`, `src/form/build-quick-app-config.ts`,
  `src/types/quick-app-form.ts`, `src/types/quick-apps.ts` (`OrchestratorConfig`/
  `QuickApp2Config.orchestrator` gains `deployments`), `src/utils/get-entity-status.ts` (a
  `getModelOptionStatus` analogous to `getSkillStatus`), `src/constants/translation-keys.ts`,
  `src/i18n/locales/en.json`.
- **APIs/dependencies**: none new. Uses the already-pinned `@epam/ai-dial-catalog`
  `AddOnCatalogModal` (already a dependency via `AddSkillsModal`) and the existing `DataContext`
  model list — no new chat-api endpoint, no new context.
- **State ownership**: stays in the existing `useQuickApp2Form` form state and `DataContext`,
  matching every other add-on-style field (`agentSkills`, `addOns`). No new context is
  introduced, per the project's "reuse before adding a context" convention.
- **Backend dependency**: the backend design this mirrors is still a draft
  (`epam/ai-dial-quickapps-backend#759`, open questions on the Chat contract pending agreement
  with `epam/ai-dial-chat#9115`). This change only authors the manifest shape the design
  proposes; until the backend ships `orchestrator.deployments` support, an app saved with
  Model options runs on its default model only (today's single-deployment behavior), same as
  if authored through the JSON editor already. **Flag for review**: whether to gate this
  editor feature behind the backend shipping, or ship it ahead since it degrades safely.
- **Breaking changes**: none. `orchestrator.deployment` keeps being read and written exactly as
  today whenever no additional model is attached; this is purely additive. Rollback is a plain
  revert — no migration, no stored-data shape change for existing apps.
- **i18n**: new strings, see "What Changes". No new RTL surface — the reused kit components
  already mirror/flip per `.claude/rules/rtl.md`.
