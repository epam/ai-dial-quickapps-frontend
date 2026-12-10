import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CatalogContentNodeType, type CatalogItem } from '@epam/ai-dial-catalog';
import { CatalogEntityType } from '@epam/ai-dial-chat-shared';

import { ButtonsI18nKeys, CatalogI18nKeys, ChatI18nKeys } from '@/constants/translation-keys';
import { click } from '@/test-utils/dom';
import { setupTestRoot } from '@/test-utils/test-root';
import { AppDetailsTab, DetailsStatus } from '@/types/entity-details';

import { AddOnDetailsPopup, type AddOnDetailsPopupProps } from '../AddOnDetailsPopup';

const { appContext, previewChunk } = vi.hoisted(() => ({
  appContext: { settings: { dialCoreExternalUrl: undefined as string | undefined } },
  // While set, the preview suspends as if its lazy chunk were still downloading.
  previewChunk: { pending: null as Promise<void> | null },
}));

vi.mock('@/context/AppContext', () => ({ useAppContext: () => appContext }));
// The canvas preview has its own tests; here it only marks where it renders.
vi.mock('@/components/SkillFilePreview/SkillFilePreview', () => ({
  SkillFilePreview: ({ fileId, fileName }: { fileId: string; fileName: string }) => {
    if (previewChunk.pending != null) throw previewChunk.pending;
    return <div role="group" aria-label={fileName} data-file-id={fileId} />;
  },
}));

const listing = {
  id: 'skills/public/research',
  name: 'User Research',
  type: CatalogEntityType.Skill,
  description: 'Listing description',
  topics: [],
  folder: ['Organization', 'research'],
} as unknown as CatalogItem;

const skillWithFiles = {
  ...listing,
  details: {
    promptContent: {
      content: 'Manifest body',
      selectedFileId: 'SKILL.md',
      files: [
        { type: CatalogContentNodeType.File, id: 'SKILL.md', name: 'SKILL.md' },
        { type: CatalogContentNodeType.File, id: 'guide.md', name: 'guide.md' },
      ],
    },
  },
} as unknown as CatalogItem;

const dom = setupTestRoot();

beforeEach(() => {
  appContext.settings.dialCoreExternalUrl = undefined;
});

const render = (props: Partial<AddOnDetailsPopupProps> = {}) => {
  dom.render(
    <AddOnDetailsPopup
      entityType={CatalogEntityType.Skill}
      name="User Research"
      folder={['Organization', 'research']}
      item={listing}
      detailsStatus={DetailsStatus.Ready}
      onRetry={vi.fn()}
      deleteLabel="Delete"
      onDelete={vi.fn()}
      onClose={vi.fn()}
      {...props}
    />,
  );
};

const dialog = () => document.body.querySelector('[role="dialog"]') as HTMLElement;

describe('AddOnDetailsPopup — catalog layout', () => {
  it('renders the catalog header: a 52px icon, the type and the folder path', () => {
    render();

    const folderPath = dialog().querySelector('nav[aria-label="Folder path"]');
    expect(folderPath?.textContent).toContain('Organization');
    expect(folderPath?.textContent).toContain('research');
    expect(dialog().querySelector('[style*="52px"]')).not.toBeNull();
  });

  it('indents the action row under the name', () => {
    render({ actions: <button type="button">Application credentials</button> });

    const button = [...dialog().querySelectorAll('button')].find(
      (node) => node.textContent === 'Application credentials',
    );
    expect(button?.parentElement?.className).toContain('ps-[60px]');
  });

  it('shows the loading skeleton as a labelled status next to the tabs', () => {
    render({ detailsStatus: DetailsStatus.Loading });

    const status = dialog().querySelector(
      `[role="status"][aria-label="${CatalogI18nKeys.DetailsLoading}"]`,
    );
    expect(status).not.toBeNull();
    expect(status?.parentElement?.querySelector('[role="tablist"]')).not.toBeNull();
  });

  it('labels Markdown controls with the app translations', () => {
    const toolset = {
      ...listing,
      type: CatalogEntityType.Toolset,
      description: '```js\nconst x = 1;\n```',
    } as unknown as CatalogItem;
    render({ entityType: CatalogEntityType.Toolset, item: toolset });

    expect(dialog().querySelector(`button[aria-label="${ChatI18nKeys.CopyCode}"]`)).not.toBeNull();
  });

  it('offers the package file selector on a multi-file skill', () => {
    render({ item: skillWithFiles });

    expect(dialog().textContent).toContain('Manifest body');
    expect(dialog().textContent).toContain('SKILL.md');
    expect(dialog().textContent).toContain(CatalogI18nKeys.DetailsContentFileCount);
  });
});

describe('AddOnDetailsPopup — package file preview', () => {
  beforeEach(() => {
    // The file selector's ui-kit Dropdown observes its trigger; jsdom has no observer.
    (globalThis as Record<string, unknown>).IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });

  const pick = async (fileName: string) => {
    // The file body is a region named by the selector trigger, which shows the current file.
    const region = dialog().querySelector('[role="region"][aria-labelledby]') as HTMLElement;
    const trigger = document.getElementById(
      region.getAttribute('aria-labelledby') ?? '',
    ) as HTMLElement;
    click(trigger);
    const row = [...document.body.querySelectorAll('[role="treeitem"]')].find((node) =>
      node.textContent?.includes(fileName),
    ) as HTMLElement;
    await act(async () => row.click());
  };
  const preview = () => dialog().querySelector('[role="group"][aria-label="guide.md"]');

  it('renders the canvas preview for a picked file', async () => {
    render({ item: skillWithFiles, onLoadSkillDetailsFile: vi.fn() });

    await pick('guide.md');

    expect(preview()?.getAttribute('data-file-id')).toBe('guide.md');
    expect(dialog().textContent).not.toContain('Manifest body');
  });

  it('shows the manifest body again when SKILL.md is picked', async () => {
    render({ item: skillWithFiles, onLoadSkillDetailsFile: vi.fn() });

    await pick('guide.md');
    await pick('SKILL.md');

    expect(preview()).toBeNull();
    expect(dialog().textContent).toContain('Manifest body');
  });

  it('announces the loading file while the preview code downloads', async () => {
    previewChunk.pending = new Promise(() => undefined);
    render({ item: skillWithFiles, onLoadSkillDetailsFile: vi.fn() });

    await pick('guide.md');

    const status = [...dialog().querySelectorAll('[role="status"]')].find(
      (node) => node.textContent === CatalogI18nKeys.DetailsContentFileLoading,
    );
    expect(status).toBeDefined();
    previewChunk.pending = null;
  });

  it('shows no preview without a file loader', async () => {
    render({ item: skillWithFiles });

    await pick('guide.md');

    expect(preview()).toBeNull();
  });
});

describe('AddOnDetailsPopup — app-owned tabs', () => {
  const agent = {
    ...listing,
    id: 'applications/research-agent',
    type: CatalogEntityType.Agent,
    description: 'About the agent',
  } as unknown as CatalogItem;
  const settingsTab = {
    id: AppDetailsTab.Settings,
    label: 'Settings',
    content: <p>Settings content</p>,
  };

  const tabNames = () =>
    [...dialog().querySelectorAll('[role="tab"]')].map((tab) => tab.textContent);
  const selectedTab = () => dialog().querySelector('[role="tab"][aria-selected="true"]');

  it('lists an app tab after the catalog tabs, with the first tab selected', () => {
    render({ entityType: CatalogEntityType.Agent, item: agent, appTabs: [settingsTab] });

    expect(tabNames().at(-1)).toBe('Settings');
    expect(tabNames().length).toBeGreaterThan(1);
    expect(selectedTab()?.textContent).not.toBe('Settings');
    expect(dialog().textContent).not.toContain('Settings content');
  });

  it('shows the app tab content when it is selected', () => {
    render({ entityType: CatalogEntityType.Agent, item: agent, appTabs: [settingsTab] });

    const tab = [...dialog().querySelectorAll<HTMLElement>('[role="tab"]')].find(
      (node) => node.textContent === 'Settings',
    );
    click(tab);

    const panel = dialog().querySelector('[role="tabpanel"]');
    expect(panel?.getAttribute('aria-label')).toBe('Settings');
    expect(panel?.textContent).toContain('Settings content');
  });

  it('renders no app tab while the entity is unavailable', () => {
    render({
      entityType: CatalogEntityType.Agent,
      item: undefined,
      unavailableText: 'This agent is no longer available',
      appTabs: [settingsTab],
    });

    expect(dialog().querySelector('[role="tablist"]')).toBeNull();
    expect(dialog().textContent).not.toContain('Settings content');
  });

  it('keeps the selection when an app tab appears later', () => {
    render({ entityType: CatalogEntityType.Agent, item: agent });
    const firstTab = selectedTab()?.textContent;

    render({ entityType: CatalogEntityType.Agent, item: agent, appTabs: [settingsTab] });

    expect(tabNames().at(-1)).toBe('Settings');
    expect(selectedTab()?.textContent).toBe(firstTab);
  });
});

describe('AddOnDetailsPopup — Connect', () => {
  const MCP_URL = 'https://core.example.com/v1/toolsets/public/figma/mcp';
  const toolset = {
    ...listing,
    type: CatalogEntityType.Toolset,
    details: { api: { resource: { endpointUrl: MCP_URL } } },
  } as unknown as CatalogItem;

  const tabNames = () =>
    [...dialog().querySelectorAll('[role="tab"]')].map((tab) => tab.textContent?.trim());

  it('shows Connect last with the endpoint when a DIAL Core URL is set', () => {
    appContext.settings.dialCoreExternalUrl = 'https://core.example.com';
    render({ entityType: CatalogEntityType.Toolset, item: toolset });

    expect(tabNames().at(-1)).toBe(CatalogI18nKeys.DetailsTabConnect);

    const connect = [...dialog().querySelectorAll<HTMLElement>('[role="tab"]')].at(-1);
    click(connect);

    expect(dialog().textContent).toContain(MCP_URL);
  });

  it('hides Connect without a DIAL Core URL', () => {
    render({ entityType: CatalogEntityType.Toolset, item: toolset });

    expect(tabNames()).not.toContain(CatalogI18nKeys.DetailsTabConnect);
  });
});

describe('AddOnDetailsPopup — catalog header actions', () => {
  // Owned and editable, so the catalog would offer Share and the Manage menu.
  const ownedToolset = {
    ...listing,
    type: CatalogEntityType.Toolset,
    isMyApp: true,
    isEditable: true,
    credentials: { authenticationType: 'OAUTH', isPublic: true, userStatus: 'SIGNED_OUT' },
  } as unknown as CatalogItem;

  const buttonLabels = () =>
    [...dialog().querySelectorAll('button')].map(
      (button) => button.getAttribute('aria-label') ?? button.textContent?.trim(),
    );

  it('shows only the credentials action and starts the login with it', () => {
    const onLogin = vi.fn().mockResolvedValue(undefined);
    render({
      entityType: CatalogEntityType.Toolset,
      item: ownedToolset,
      credentials: { onLogin, onLogout: vi.fn() },
    });

    expect(buttonLabels()).toContain(ButtonsI18nKeys.LogIn);
    expect(buttonLabels()).not.toContain('Share');
    expect(buttonLabels()).not.toContain(ButtonsI18nKeys.Manage);
    expect(buttonLabels()).not.toContain('Use in chat');

    const login = [...dialog().querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === ButtonsI18nKeys.LogIn,
    );
    click(login);

    expect(onLogin).toHaveBeenCalledWith({ apiKey: undefined });
  });

  it('shows no credentials action without credentials handlers', () => {
    render({ entityType: CatalogEntityType.Toolset, item: ownedToolset });

    expect(buttonLabels()).not.toContain(ButtonsI18nKeys.LogIn);
  });
});

describe('AddOnDetailsPopup — organization credentials banner', () => {
  const publicToolset = (credentials: Record<string, unknown>) =>
    ({
      ...listing,
      type: CatalogEntityType.Toolset,
      credentials: { authenticationType: 'OAUTH', isPublic: true, ...credentials },
    }) as unknown as CatalogItem;

  it('shows the banner when organization credentials are in use and the user is signed out', () => {
    render({
      entityType: CatalogEntityType.Toolset,
      item: publicToolset({ userStatus: 'SIGNED_OUT', globalStatus: 'SIGNED_IN' }),
    });

    expect(dialog().textContent).toContain(CatalogI18nKeys.CredentialsOrgFallbackBannerOAuthTitle);
    expect(dialog().textContent).toContain(
      CatalogI18nKeys.CredentialsOrgFallbackBannerOAuthDescription,
    );
  });

  it('shows no banner once the user is signed in personally', () => {
    render({
      entityType: CatalogEntityType.Toolset,
      item: publicToolset({ userStatus: 'SIGNED_IN', globalStatus: 'SIGNED_IN' }),
    });

    expect(dialog().textContent).not.toContain(
      CatalogI18nKeys.CredentialsOrgFallbackBannerOAuthTitle,
    );
  });

  it('shows no banner without organization credentials', () => {
    render({
      entityType: CatalogEntityType.Toolset,
      item: publicToolset({ userStatus: 'SIGNED_OUT', globalStatus: 'SIGNED_OUT' }),
    });

    expect(dialog().textContent).not.toContain(
      CatalogI18nKeys.CredentialsOrgFallbackBannerOAuthTitle,
    );
  });
});
