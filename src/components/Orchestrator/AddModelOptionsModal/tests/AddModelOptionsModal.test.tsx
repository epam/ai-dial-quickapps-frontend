import { type AddOnCatalogModalProps, CatalogLoadStatus } from '@epam/ai-dial-catalog';
import { CatalogEntityType } from '@epam/ai-dial-chat-shared';
import { describe, expect, it, vi } from 'vitest';

import {
  ApplicationEditorI18nKeys,
  BasicI18nKeys,
  DeploymentSelectorI18nKeys,
} from '@/constants/translation-keys';
import { setupTestRoot } from '@/test-utils/test-root';
import { DialEntityType } from '@/types/dial-entities';
import type { DialModel } from '@/types/dial-entities';

import { AddModelOptionsModal } from '../AddModelOptionsModal';

const { captured, SHARED } = vi.hoisted(() => ({
  captured: { props: undefined as unknown },
  SHARED: {
    labels: { cancel: 'cancel', add: 'add' },
    status: 'ready',
    error: 'chat-api error',
    onRetry: () => undefined,
  },
}));

const USER_BUCKET = 'user-bucket-123';

const makeModel = (overrides: Partial<DialModel>): DialModel => ({
  id: 'models/gemini__1.0.3',
  reference: 'gemini',
  name: 'Gemini',
  type: DialEntityType.Model,
  version: '1.0.3',
  features: { tools: true },
  ...overrides,
});

const DEFAULT_MODEL = makeModel({});
const CLAUDE = makeModel({
  id: `models/${USER_BUCKET}/claude__1.0.0`,
  name: 'Anthropic Claude',
  version: '1.0.0',
});
const NO_TOOLS = makeModel({ id: 'models/no-tools__1.0.0', name: 'No tools', features: {} });
const HIDDEN = makeModel({ id: 'models/.dial_folder__1.0.0', name: '.dial_folder' });

let models: DialModel[] = [];

vi.mock('@/context/DataContext', () => ({
  useDataContext: () => ({ modelsWithFavorites: models, userBucket: USER_BUCKET }),
}));
vi.mock('@/hooks/use-catalog-picker-shared-props', () => ({
  useCatalogPickerSharedProps: () => SHARED,
}));
vi.mock('@epam/ai-dial-catalog', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@epam/ai-dial-catalog')>()),
  AddOnCatalogModal: (props: unknown) => {
    captured.props = props;
    return null;
  },
}));

const dom = setupTestRoot();

describe('AddModelOptionsModal', () => {
  it('offers the selectable models, excluding the current default model', () => {
    models = [DEFAULT_MODEL, CLAUDE, NO_TOOLS, HIDDEN];
    const onConfirm = vi.fn();
    const value = [CLAUDE.id];
    dom.render(
      <AddModelOptionsModal
        defaultModelId={DEFAULT_MODEL.id}
        value={value}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    );

    const props = captured.props as AddOnCatalogModalProps;
    expect(props.type).toBe(CatalogEntityType.Model);
    expect(props.items.map((item) => item.id)).toEqual([CLAUDE.id]);
    expect(props.attachedIds).toEqual(value);
    expect(props.onConfirm).toBe(onConfirm);
  });

  it('labels the popup for model options', () => {
    models = [DEFAULT_MODEL];
    dom.render(
      <AddModelOptionsModal
        defaultModelId={DEFAULT_MODEL.id}
        value={[]}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const { labels } = captured.props as AddOnCatalogModalProps;
    expect(labels).toMatchObject({
      title: ApplicationEditorI18nKeys.OrchestratorModelOptionsAdd,
      catalog: ApplicationEditorI18nKeys.OrchestratorCatalogTitle,
      search: ApplicationEditorI18nKeys.OrchestratorSearchPlaceholder,
      loading: DeploymentSelectorI18nKeys.Loading,
      failedToLoad: DeploymentSelectorI18nKeys.Error,
      empty: BasicI18nKeys.NotAvailable,
      selectAll: ApplicationEditorI18nKeys.OrchestratorModelOptionsSelectAll,
    });
    expect(labels.selectRow?.('Anthropic Claude')).toBe(ApplicationEditorI18nKeys.AddOnsSelect);
  });

  it('hands over the shared picker strings and the load state', () => {
    models = [DEFAULT_MODEL];
    dom.render(
      <AddModelOptionsModal
        defaultModelId={DEFAULT_MODEL.id}
        value={[]}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const props = captured.props as AddOnCatalogModalProps;
    expect(props.labels).toMatchObject(SHARED.labels);
    expect(props.status).toBe(CatalogLoadStatus.Ready);
    expect(props.error).toBe(SHARED.error);
    expect(props.onRetry).toBe(SHARED.onRetry);
    expect(props.listProps?.columnVisibility?.favorite?.(CatalogEntityType.Model)).toBe(false);
  });
});
