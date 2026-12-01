# Tasks

Slicing strategy: risk-first, starting with the security boundary and its regression tests, then deployment guidance and integration verification.

## 1. Restrict editor messaging

- [x] 1.1 Update `src/utils/allowed-origins.ts` to normalize explicit HTTP(S) origins, ignore invalid or wildcard entries, deduplicate, and fail closed for inbound and outbound editor messages. Preserve extensionless TypeScript imports and bundler resolution. **Verification:** `npx vitest run src/utils/tests/allowed-origins.test.ts`, `npm run lint`, `npm run typecheck`.
- [x] 1.2 Update `src/utils/tests/allowed-origins.test.ts` and `src/utils/tests/read-host-editor-message.test.ts` to test missing, wildcard-only, mixed, malformed, multiple, equivalent and untrusted origins, parent source and exact targets. **Verification:** `npx vitest run src/utils/tests/allowed-origins.test.ts src/utils/tests/read-host-editor-message.test.ts`, `npm run lint`, `npm run typecheck`.
- [x] 1.3 Update impacted host-message integration tests for explicit configured origins, including configuration failure and save outcomes. **Verification:** run the affected Vitest files, `npm run lint`, `npm run typecheck` and `npm test`.

## 2. Migration and integration

- [x] 2.1 Update `README.md` and `.env.template` to document exact host origins, mixed wildcard behavior, and fail-closed migration; verify examples against `src/utils/tests/allowed-origins.test.ts` and review documentation for contradictions.
- [x] 2.2 Verify browser behavior for exact target delivery, parent navigation and opaque origins with automated browser tests when supported; record any unavailable browser coverage explicitly. Run `npm run build`, `npm run lint`, `npm test`, `openspec validate restrict-host-message-origin --strict` and check CodeQL on the PR if available.

  Browser tests passed in Chrome using `node --test tests/browser/allowed-origins.browser.mjs`. Parent navigation coverage recreates the iframe and does not test an in-flight navigation race; Firefox, WebKit and other opaque schemes were not tested. CodeQL is unavailable until a PR is opened.

## Workflow follow-up

- Review and sync or archive the change after implementation and quality review.
