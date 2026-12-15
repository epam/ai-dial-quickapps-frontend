import { act, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApplicationEditorI18nKeys } from '@/constants/translation-keys';
import { click, getAccessibleName, getButton } from '@/test-utils/dom';
import { setupTestRoot } from '@/test-utils/test-root';
import { LoadStatus } from '@/types/load-status';

import ModelOptionsList from '../ModelOptionsList';

const data = vi.hoisted(() => ({ status: 'ready' as LoadStatus }));

const MODELS_MAP = {
  'model-a': { id: 'model-a', name: 'Model A', version: '2.1', iconUrl: 'icons/a.svg' },
  'model-b': { id: 'model-b', name: 'Model B' },
};

vi.mock('@/context/DataContext', () => ({
  useDataContext: () => ({ modelsMap: MODELS_MAP, status: data.status }),
}));

const dom = setupTestRoot();

const Harness = ({
  initial,
  toolSupportingModelIds,
}: {
  initial: string[];
  toolSupportingModelIds?: string[];
}) => {
  const [value, setValue] = useState(initial);
  return (
    <>
      <output data-testid="value">{value.join('|')}</output>
      <ModelOptionsList
        value={value}
        toolSupportingModelIds={toolSupportingModelIds}
        onRemove={(id) => setValue((prev) => prev.filter((x) => x !== id))}
      />
    </>
  );
};

const render = async (initial: string[], toolSupportingModelIds?: string[]) => {
  await act(async () => {
    dom.root.render(<Harness initial={initial} toolSupportingModelIds={toolSupportingModelIds} />);
  });
};

const getItem = (name: string) =>
  [...dom.container.querySelectorAll('li')].find((item) => item.textContent?.includes(name));

const getRemoveButton = (name: string) => {
  const item = getItem(name);
  return item && getButton(ApplicationEditorI18nKeys.OrchestratorModelOptionsRemove, item);
};

const getStatus = (name: string) => {
  const button = getItem(name)?.querySelector('button');
  const describedBy = button?.getAttribute('aria-describedby');
  return describedBy ? document.getElementById(describedBy) : null;
};

const isErrorLine = (status: Element | null) => status?.querySelector('.text-error') != null;

afterEach(() => {
  data.status = LoadStatus.Ready;
});

describe('ModelOptionsList', () => {
  it('renders nothing without attached model options', async () => {
    await render([]);

    expect(dom.container.querySelector('ul')).toBeNull();
  });

  it('lists the attached models in order with their name and version', async () => {
    await render(['model-a', 'model-b']);

    const items = [...dom.container.querySelectorAll('li')];
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('Model A'),
      expect.stringContaining('Model B'),
    ]);
    expect(items[0].textContent).toContain('2.1');
    expect(items[1].textContent).not.toMatch(/\d+\.\d+/);
  });

  it('falls back to the raw id for an id not yet loaded', async () => {
    await render(['model-missing']);

    expect(getItem('model-missing')).toBeTruthy();
  });

  it('gives each row a button named by the model, followed by a remove button', async () => {
    await render(['model-a']);

    const names = [...dom.container.querySelectorAll('li button')].map(getAccessibleName);
    expect(names).toEqual(['Model A 2.1', ApplicationEditorI18nKeys.OrchestratorModelOptionsRemove]);
  });

  it('flags a model no longer present in the catalog once it has loaded', async () => {
    await render(['model-missing']);

    const status = getStatus('model-missing');
    expect(status?.textContent).toBe(ApplicationEditorI18nKeys.AddOnsUnavailableRemovalRequired);
    expect(isErrorLine(status)).toBe(true);
  });

  it('flags a loaded model that is no longer tool-capable', async () => {
    await render(['model-a'], ['model-b']);

    const status = getStatus('Model A');
    expect(status?.textContent).toBe(ApplicationEditorI18nKeys.AddOnsUnavailableRemovalRequired);
  });

  it('shows no status line for a listed, tool-capable model', async () => {
    await render(['model-a'], ['model-a', 'model-b']);

    expect(getStatus('Model A')).toBeNull();
  });

  it.each([LoadStatus.Idle, LoadStatus.Loading, LoadStatus.Error])(
    'does not flag a missing model while the catalog is %s',
    async (status) => {
      data.status = status;
      await render(['model-missing']);

      expect(getStatus('model-missing')).toBeNull();
    },
  );

  it('removes a model from the list and moves focus to the remaining row', async () => {
    await render(['model-a', 'model-b']);

    click(getRemoveButton('Model B'));

    expect(dom.container.querySelector('[data-testid="value"]')?.textContent).toBe('model-a');
    expect(document.activeElement).toBe(dom.container.querySelector('li button'));
  });
});
