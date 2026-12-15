import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApplicationEditorI18nKeys, ButtonsI18nKeys } from '@/constants/translation-keys';
import { click, getButton } from '@/test-utils/dom';
import { setupTestRoot } from '@/test-utils/test-root';

import ModelOptionsSection from '../ModelOptionsSection';

vi.mock('@/components/Orchestrator/ModelOptionsList/ModelOptionsList', () => ({
  default: ({ value }: { value: string[] }) => (
    <ul data-testid="model-options-list" data-value={value.join(',')} />
  ),
}));

const { captured } = vi.hoisted(() => ({
  captured: { defaultModelId: undefined as string | undefined, value: undefined as string[] | undefined },
}));

vi.mock('@/components/Orchestrator/AddModelOptionsModal/AddModelOptionsModal', () => ({
  AddModelOptionsModal: ({
    defaultModelId,
    value,
    onConfirm,
  }: {
    defaultModelId: string;
    value: string[];
    onConfirm: (ids: string[]) => void;
  }) => {
    captured.defaultModelId = defaultModelId;
    captured.value = value;
    return (
      <div data-testid="add-model-options-modal">
        <button type="button" onClick={() => onConfirm(['model-a', 'model-c'])}>
          Confirm
        </button>
      </div>
    );
  },
}));

const dom = setupTestRoot();

const render = (props: Partial<Parameters<typeof ModelOptionsSection>[0]> = {}) =>
  dom.render(<ModelOptionsSection model="default-model" value={[]} onChange={vi.fn()} {...props} />);

const getSectionName = () => {
  const labelledBy = dom.container.querySelector('section')?.getAttribute('aria-labelledby');
  return labelledBy ? document.getElementById(labelledBy)?.textContent : undefined;
};

afterEach(() => {
  document.documentElement.dir = '';
});

describe('ModelOptionsSection', () => {
  it('is a "Model options" section with the Add button at the end of its header', () => {
    render();

    expect(getSectionName()).toBe(ApplicationEditorI18nKeys.OrchestratorModelOptions);
    const button = getButton(ButtonsI18nKeys.Add);
    expect(button?.closest('section')).toBe(dom.container.querySelector('section'));
  });

  it('shows the empty description and no list when there are no model options', () => {
    render({ value: [] });

    expect(dom.container.textContent).toContain(
      ApplicationEditorI18nKeys.OrchestratorModelOptionsDescription,
    );
    expect(dom.container.querySelector('[data-testid="model-options-list"]')).toBeNull();
  });

  it('shows the list and no description once model options are attached', async () => {
    render({ value: ['model-a', 'model-b'] });
    // Let the lazily loaded list module resolve.
    await act(async () => {});

    expect(dom.container.textContent).not.toContain(
      ApplicationEditorI18nKeys.OrchestratorModelOptionsDescription,
    );
    expect(
      dom.container.querySelector('[data-testid="model-options-list"]')?.getAttribute('data-value'),
    ).toBe('model-a,model-b');
  });

  it('disables the Add button when disabled', () => {
    render({ isDisabled: true });

    expect((getButton(ButtonsI18nKeys.Add) as HTMLButtonElement)?.disabled).toBe(true);
  });

  it('does not render the Add popup until the Add button is clicked', () => {
    render();

    expect(dom.container.querySelector('[data-testid="add-model-options-modal"]')).toBeNull();
  });

  it('opens the Add popup with the default model excluded and the current selection checked', async () => {
    render({ model: 'default-model', value: ['model-a'] });

    click(getButton(ButtonsI18nKeys.Add));
    await act(async () => {});

    expect(dom.container.querySelector('[data-testid="add-model-options-modal"]')).not.toBeNull();
    expect(captured.defaultModelId).toBe('default-model');
    expect(captured.value).toEqual(['model-a']);
  });

  it('updates the selection and closes the popup on confirm', async () => {
    const onChange = vi.fn();
    render({ value: ['model-a'], onChange });

    click(getButton(ButtonsI18nKeys.Add));
    await act(async () => {});
    click(getButton('Confirm'));

    expect(onChange).toHaveBeenCalledWith(['model-a', 'model-c']);
    expect(dom.container.querySelector('[data-testid="add-model-options-modal"]')).toBeNull();
  });

  it('keeps the Add action at the header’s end side in a right-to-left document', () => {
    document.documentElement.dir = 'rtl';
    render();

    const section = dom.container.querySelector('section');
    expect(getButton(ButtonsI18nKeys.Add)?.closest('section')).toBe(section);
    expect(section?.outerHTML).not.toMatch(/\b(ml|mr|pl|pr|left|right|text-left|text-right)-/);
  });
});

