import { afterEach, describe, expect, it, vi } from 'vitest';

import { isOriginAllowed, parseAllowedOrigins, postToHost } from '@/utils/allowed-origins';

const CHAT = 'https://chat.example.com';
const ADMIN = 'https://admin.example.com';

const INVALID_ORIGINS = [
  '*',
  'null',
  'chat.example.com',
  'data:text/plain,foo',
  'https://user@chat.example.com',
  'https://@chat.example.com',
  'https://chat.example.com/path',
  'https://chat.example.com/a/..',
  'https://chat.example.com?',
  'https://chat.example.com#',
  'https://chat.example.com\\path',
];

describe('parseAllowedOrigins', () => {
  it.each([
    [undefined, []],
    ['', []],
    [42, []],
    [CHAT, [CHAT]],
    ['*', ['*']],
    [`${CHAT}, ${ADMIN}`, [CHAT, ADMIN]],
    [`${CHAT} ${ADMIN}/`, [CHAT, ADMIN]],
    [
      [CHAT, ` ${ADMIN} `, 1, ''],
      [CHAT, ADMIN],
    ],
  ])('parses %j into %j', (value, expected) => {
    expect(parseAllowedOrigins(value)).toEqual(expected);
  });
});

describe('isOriginAllowed', () => {
  it('rejects missing and wildcard-only configuration', () => {
    expect(isOriginAllowed(CHAT)).toBe(false);
    expect(isOriginAllowed(CHAT, [])).toBe(false);
    expect(isOriginAllowed(CHAT, ['*'])).toBe(false);
  });

  it('does not turn invalid paths into trusted origins during parsing', () => {
    expect(isOriginAllowed(CHAT, parseAllowedOrigins(`${CHAT}///`))).toBe(false);
    expect(isOriginAllowed(CHAT, parseAllowedOrigins(`${CHAT}/a/../`))).toBe(false);
  });

  it('accepts only explicit valid origins and canonicalizes configured entries', () => {
    expect(isOriginAllowed(CHAT, ['*', 'https://CHAT.example.com:443/'])).toBe(true);
    expect(isOriginAllowed(ADMIN, [CHAT, ADMIN])).toBe(true);
    expect(isOriginAllowed('https://evil.example.com', [CHAT, '*'])).toBe(false);
    expect(isOriginAllowed('null', INVALID_ORIGINS)).toBe(false);
    expect(isOriginAllowed(CHAT, INVALID_ORIGINS)).toBe(false);
  });
});

describe('postToHost', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends nothing with missing or wildcard-only origins', () => {
    const postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => {});
    postToHost({ type: 'READY' });
    postToHost({ type: 'READY' }, ['*']);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('posts once per distinct valid origin and ignores wildcard and invalid entries', () => {
    const postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => {});
    postToHost({ type: 'READY' }, [
      ...INVALID_ORIGINS,
      CHAT,
      'https://CHAT.example.com:443/',
      ADMIN,
    ]);
    expect(postMessage.mock.calls).toEqual([
      [{ type: 'READY' }, CHAT],
      [{ type: 'READY' }, ADMIN],
    ]);
  });

  it('continues posting if a target throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const postMessage = vi
      .spyOn(window.parent, 'postMessage')
      .mockImplementationOnce(() => {
        throw new Error('delivery failed');
      })
      .mockImplementation(() => {});
    postToHost({ type: 'READY' }, [CHAT, ADMIN]);
    expect(postMessage).toHaveBeenLastCalledWith({ type: 'READY' }, ADMIN);
  });
});
