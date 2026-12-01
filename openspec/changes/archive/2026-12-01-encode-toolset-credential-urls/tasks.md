# Tasks

## 1. API-key credential URL encoding — vertical slice

- [x] 1.1 Update `src/hooks/use-toolset-credentials.ts` so login and logout body `url` values use `encodeDialPath(toolsetId)`; update `src/hooks/tests/use-toolset-credentials.test.tsx` so the encoder mock models per-segment encoding and add login/logout cases for an ID containing a space. **Verification:** run `npx vitest run --coverage.enabled=false src/hooks/tests/use-toolset-credentials.test.tsx`, `npm run lint`, and `npm run typecheck`; assertions must show `%20` in both request DTO URLs while ordinary IDs and OAuth behavior remain unchanged.

## 2. Integration verification

- [x] 2.1 Run the full test suite and production build, and validate the OpenSpec change. **Verification:** `npm test`, `npm run build`, and `openspec validate "encode-toolset-credential-urls" --type change` all pass.

## Workflow follow-up

- After implementation and review pass, open a PR against `development` that references Issue #10103 neutrally (for example, `Related to #10103`); do not use GitHub closing keywords, and end the PR description with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- Archive the completed OpenSpec change after review, following the repository workflow.
