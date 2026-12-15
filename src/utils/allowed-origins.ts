/**
 * Accepts `allowedOrigin` either as a string array or as a single string with
 * comma- and/or whitespace-separated origins. Trailing slashes are dropped so
 * `https://chat.example.com/` still matches `event.origin`.
 */
export const parseAllowedOrigins = (value: unknown): string[] => {
  let raw: unknown[] = [];
  if (typeof value === 'string') raw = value.split(/[\s,]+/);
  else if (Array.isArray(value)) raw = value;

  return raw
    .filter((origin): origin is string => typeof origin === 'string')
    .map((origin) => origin.trim())
    .map((origin) => (/^https?:\/\/[^\s@/?#\\]+\/$/i.test(origin) ? origin.slice(0, -1) : origin))
    .filter(Boolean);
};

// Reject paths before URL normalization so dot segments cannot turn a path into an origin.
const getExplicitOrigins = (allowedOrigins: string[]): string[] => {
  const origins = new Set<string>();
  for (const entry of allowedOrigins) {
    if (!/^https?:\/\/[^\s@/?#\\]+\/?$/i.test(entry)) continue;
    try {
      const url = new URL(entry);
      if (url.username || url.password) continue;
      origins.add(url.origin);
    } catch {
      // Invalid entries do not grant access.
    }
  }
  return [...origins];
};

export const isOriginAllowed = (origin: string, allowedOrigins: string[] = []): boolean =>
  getExplicitOrigins(allowedOrigins).includes(origin);

/**
 * `postMessage` takes a single target origin, so with several allowed origins
 * the message is posted once per origin: the browser silently drops every copy
 * whose target doesn't match the parent's actual origin, so only the real host
 * receives it.
 */
export const postToHost = (message: unknown, allowedOrigins: string[] = []): void => {
  getExplicitOrigins(allowedOrigins).forEach((origin) => {
    try {
      window.parent.postMessage(message, origin);
    } catch (error) {
      // A malformed entry (e.g. missing scheme) makes postMessage throw; keep posting to the rest.
      console.error(`Invalid allowedOrigin entry "${origin}"`, error);
    }
  });
};
