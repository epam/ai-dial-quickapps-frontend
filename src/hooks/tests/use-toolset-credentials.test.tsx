import { act, type FC } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  useToolsetCredentials,
  type UseToolsetCredentialsResult,
} from '@/hooks/use-toolset-credentials';
import { setupTestRoot } from '@/test-utils/test-root';
import { DialEntityType } from '@/types/dial-entities';
import { type DialToolset, ToolsetAuthStatus, ToolsetAuthType } from '@/types/dial-entities';

const HOST = 'https://host';

const { toolsetsApi, dataContext } = vi.hoisted(() => ({
  toolsetsApi: { loginToolset: vi.fn(), logoutToolset: vi.fn() },
  dataContext: { applyToolsetAuthResult: vi.fn(), refreshToolsets: vi.fn() },
}));

vi.mock('@/context/AppContext', () => ({
  useAppContext: () => ({ settings: { allowedOrigins: [HOST] } }),
}));
vi.mock('@/context/DataContext', () => ({ useDataContext: () => dataContext }));
vi.mock('@/utils/chat-api-client', () => ({ toolsetsApi }));
vi.mock('@/utils/dial-client', () => ({
  encodeDialPath: (id: string) => id.split('/').map(encodeURIComponent).join('/'),
}));

const OAUTH: DialToolset = {
  id: 'toolsets/public/figma',
  reference: 'toolsets/public/figma',
  name: 'Figma',
  type: DialEntityType.Toolset,
  authSettings: {
    authenticationType: ToolsetAuthType.OAuth,
    authStatus: ToolsetAuthStatus.SignedOut,
  },
};

// Not under `toolsets/public/`, so it signs in for the whole workspace.
const PRIVATE_API_KEY: DialToolset = {
  ...OAUTH,
  id: 'toolsets/user-bucket/jira',
  authSettings: {
    authenticationType: ToolsetAuthType.ApiKey,
    authStatus: ToolsetAuthStatus.SignedOut,
  },
};

const PRIVATE_API_KEY_WITH_SPACE: DialToolset = {
  ...PRIVATE_API_KEY,
  id: 'toolsets/user-bucket/test toolset',
  reference: 'toolsets/user-bucket/test toolset',
  name: 'test toolset',
};

let latest: UseToolsetCredentialsResult;
let postMessage: ReturnType<typeof vi.spyOn>;
const dom = setupTestRoot();

const Probe: FC<{ toolset?: DialToolset }> = ({ toolset }) => {
  latest = useToolsetCredentials(toolset);
  return null;
};

const render = async (toolset?: DialToolset) => {
  await act(async () => dom.root.render(<Probe toolset={toolset} />));
};

const postFromHost = async (
  data: unknown,
  origin = HOST,
  source: MessageEventSource | null = window.parent,
) => {
  await act(async () => {
    window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
  });
};

/** Starts an action and returns whether its promise has settled after the given step. */
const track = (promise: Promise<void>) => {
  const state = { isSettled: false };
  void promise.then(() => (state.isSettled = true));
  return state;
};

beforeEach(() => {
  vi.clearAllMocks();
  postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => {});
});

afterEach(() => {
  postMessage.mockRestore();
});

describe('useToolsetCredentials — OAuth through the host', () => {
  it('posts the login request and settles on the matching success', async () => {
    await render(OAUTH);

    let login = { isSettled: false };
    await act(async () => {
      login = track(latest.onLogin({}));
    });

    expect(postMessage).toHaveBeenCalledWith(
      { type: 'REQUEST_TOOLSET_LOGIN', toolsetId: OAUTH.id },
      HOST,
    );
    expect(login.isSettled).toBe(false);

    await postFromHost({ type: 'TOOLSET_LOGIN_RESULT', toolsetId: OAUTH.id, success: true });

    expect(login.isSettled).toBe(true);
    expect(dataContext.applyToolsetAuthResult).toHaveBeenCalledWith(
      expect.objectContaining({ toolsetId: OAUTH.id }),
      ToolsetAuthStatus.SignedIn,
    );
  });

  it('settles on a failed result without rejecting or changing the status', async () => {
    await render(OAUTH);

    let login = { isSettled: false };
    await act(async () => {
      login = track(latest.onLogin({}));
    });
    await postFromHost({ type: 'TOOLSET_LOGIN_RESULT', toolsetId: OAUTH.id, success: false });

    expect(login.isSettled).toBe(true);
    expect(dataContext.applyToolsetAuthResult).not.toHaveBeenCalled();
  });

  it('ignores results from other origins, for other toolsets or of another kind', async () => {
    await render(OAUTH);

    let login = { isSettled: false };
    await act(async () => {
      login = track(latest.onLogin({}));
    });
    await postFromHost(
      { type: 'TOOLSET_LOGIN_RESULT', toolsetId: OAUTH.id, success: true },
      'https://evil',
    );
    await postFromHost({ type: 'TOOLSET_LOGIN_RESULT', toolsetId: 'toolsets/x', success: true });
    await postFromHost({ type: 'TOOLSET_LOGOUT_RESULT', toolsetId: OAUTH.id, success: true });

    expect(login.isSettled).toBe(false);
    expect(dataContext.applyToolsetAuthResult).not.toHaveBeenCalled();
  });

  it('keeps a login pending when another window sends a matching result', async () => {
    await render(OAUTH);
    const foreignFrame = document.createElement('iframe');
    dom.container.append(foreignFrame);
    let login = { isSettled: false };
    await act(async () => {
      login = track(latest.onLogin({}));
    });
    const result = { type: 'TOOLSET_LOGIN_RESULT', toolsetId: OAUTH.id, success: true };

    await postFromHost(result, HOST, foreignFrame.contentWindow);

    expect(login.isSettled).toBe(false);
    expect(dataContext.applyToolsetAuthResult).not.toHaveBeenCalled();

    await postFromHost(result);
    expect(login.isSettled).toBe(true);
    expect(dataContext.applyToolsetAuthResult).toHaveBeenCalledTimes(1);
    expect(dataContext.refreshToolsets).not.toHaveBeenCalled();
  });

  it.each([
    { success: undefined },
    { success: 'true' },
    { reason: { message: 'access denied' } },
    { credentialsLevel: 'ADMIN' },
    { credentials: { authenticationType: ToolsetAuthType.OAuth, userStatus: 1 } },
    { credentials: { authenticationType: 'unknown' } },
  ])('does not consume a pending login for malformed result fields: %j', async (fields) => {
    await render(OAUTH);
    let login = { isSettled: false };
    await act(async () => {
      login = track(latest.onLogin({}));
    });
    const result = { type: 'TOOLSET_LOGIN_RESULT', toolsetId: OAUTH.id, success: true };

    await postFromHost({ ...result, ...fields });

    expect(login.isSettled).toBe(false);
    expect(dataContext.applyToolsetAuthResult).not.toHaveBeenCalled();

    await postFromHost(result);
    expect(login.isSettled).toBe(true);
    expect(dataContext.applyToolsetAuthResult).toHaveBeenCalledTimes(1);
    expect(dataContext.refreshToolsets).not.toHaveBeenCalled();
  });

  it('applies validated host credentials unchanged before resolving the request', async () => {
    await render(OAUTH);
    let login = { isSettled: false };
    await act(async () => {
      login = track(latest.onLogin({}));
    });
    const result = {
      type: 'TOOLSET_LOGIN_RESULT',
      toolsetId: OAUTH.id,
      success: true,
      credentialsLevel: 'USER',
      credentials: {
        authenticationType: ToolsetAuthType.OAuth,
        userStatus: ToolsetAuthStatus.SignedIn,
        isPublic: true,
      },
    };

    await postFromHost(result);

    expect(dataContext.applyToolsetAuthResult).toHaveBeenCalledWith(
      result,
      ToolsetAuthStatus.SignedIn,
    );
    expect(login.isSettled).toBe(true);
    expect(dataContext.refreshToolsets).not.toHaveBeenCalled();
  });

  it('logs out through the host', async () => {
    await render(OAUTH);

    await act(async () => {
      void latest.onLogout();
    });
    await postFromHost({ type: 'TOOLSET_LOGOUT_RESULT', toolsetId: OAUTH.id, success: true });

    expect(postMessage).toHaveBeenCalledWith(
      { type: 'REQUEST_TOOLSET_LOGOUT', toolsetId: OAUTH.id },
      HOST,
    );
    expect(dataContext.applyToolsetAuthResult).toHaveBeenCalledWith(
      expect.anything(),
      ToolsetAuthStatus.SignedOut,
    );
  });
});

describe('useToolsetCredentials — API key through chat-api', () => {
  it('adds the key at the workspace level for a private toolset and refreshes', async () => {
    toolsetsApi.loginToolset.mockResolvedValue({});
    await render(PRIVATE_API_KEY);

    await act(async () => latest.onLogin({ apiKey: 'secret' }));

    expect(postMessage).not.toHaveBeenCalled();
    expect(toolsetsApi.loginToolset).toHaveBeenCalledWith({
      toolsetName: PRIVATE_API_KEY.id,
      toolsetLoginBodyDto: {
        url: PRIVATE_API_KEY.id,
        credentialsLevel: 'GLOBAL',
        authenticationType: 'API_KEY',
        apiKey: 'secret',
      },
    });
    expect(dataContext.refreshToolsets).toHaveBeenCalled();
  });

  it('encodes spaces in API-key toolset IDs when logging in', async () => {
    toolsetsApi.loginToolset.mockResolvedValue({});
    await render(PRIVATE_API_KEY_WITH_SPACE);

    await act(async () => latest.onLogin({ apiKey: 'secret' }));

    expect(toolsetsApi.loginToolset).toHaveBeenCalledWith({
      toolsetName: 'toolsets/user-bucket/test%20toolset',
      toolsetLoginBodyDto: {
        url: 'toolsets/user-bucket/test%20toolset',
        credentialsLevel: 'GLOBAL',
        authenticationType: 'API_KEY',
        apiKey: 'secret',
      },
    });
  });

  it('deletes the key', async () => {
    toolsetsApi.logoutToolset.mockResolvedValue({});
    await render(PRIVATE_API_KEY);

    await act(async () => latest.onLogout());

    expect(toolsetsApi.logoutToolset).toHaveBeenCalledWith({
      toolsetName: PRIVATE_API_KEY.id,
      toolsetLogoutBodyDto: {
        url: PRIVATE_API_KEY.id,
        credentialsLevel: 'GLOBAL',
        authenticationType: 'API_KEY',
      },
    });
  });

  it('encodes spaces in API-key toolset IDs when logging out', async () => {
    toolsetsApi.logoutToolset.mockResolvedValue({});
    await render(PRIVATE_API_KEY_WITH_SPACE);

    await act(async () => latest.onLogout());

    expect(toolsetsApi.logoutToolset).toHaveBeenCalledWith({
      toolsetName: 'toolsets/user-bucket/test%20toolset',
      toolsetLogoutBodyDto: {
        url: 'toolsets/user-bucket/test%20toolset',
        credentialsLevel: 'GLOBAL',
        authenticationType: 'API_KEY',
      },
    });
  });

  it('resolves on a failed request and leaves the status unchanged', async () => {
    toolsetsApi.loginToolset.mockRejectedValue(new Error('401'));
    await render(PRIVATE_API_KEY);

    await act(async () => latest.onLogin({ apiKey: 'wrong' }));

    expect(dataContext.refreshToolsets).not.toHaveBeenCalled();
  });
});
