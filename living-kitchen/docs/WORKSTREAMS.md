# Workstreams

Two developers, each with their own Claude Code and their own branches. Every file has one owner. Only the owner changes it.

| Files | Owner |
| --- | --- |
| `packages/contracts/**` | CORE |
| `packages/core/**` | CORE |
| `packages/mocks/**` | CORE |
| `tests/**`, `docs/**`, `HANDOFF.md` | CORE |
| `apps/mobile/src/services.ts` | CORE |
| **Shared configuration:** every `package.json`, `bun.lock`, every `tsconfig.json`, `apps/mobile/app.json`, `.gitignore` | CORE |
| `apps/mobile/App.tsx`, `apps/mobile/index.ts` | UI |
| Everything else in `apps/mobile/src/**` | UI |
| `apps/mobile/assets/**` | UI |

**CORE** builds business logic, backend, database, repositories, scanning, OCR, nutrition and expiry calculations, recipe ranking, notification logic and their tests.

**UI** builds screens, components, the design system, themes, animations, navigation, interaction and their tests.

UI needs a library, an icon entry in `app.json`, or a missing field? Ask CORE. That keeps the lockfile and configuration free of conflicts.

## Branches

| Branch | Who commits | What it holds |
| --- | --- | --- |
| `main` | Nobody directly | Finished work from both. Changes only through a pull request. |
| `core` | CORE only | CORE's work in progress. |
| `ui` | UI only | UI's work in progress. |

`core` and `ui` are permanent. Do not delete them after a merge.

- **Look, but do not touch.** Both branches are on GitHub, so each side can read the other's. Never commit to it, and never merge it into yours: finished work arrives through `main`.
- **Before a pull request:** merge `main` into your branch, run `bun run check`, and confirm that `git diff --stat origin/main...HEAD` lists only files you own.
- **Merging:** use "Create a merge commit". Squashing makes permanent branches conflict later.
- **After any merge into `main`:** both sides merge `main` into their branch.
- Open a pull request as soon as one piece works. Small ones are easier to check.

To see what the other side is doing:

```
git fetch
git log --oneline origin/main..origin/core
git diff origin/main...origin/core
```

## Changing a contract

1. **Request.** Whoever needs it opens a GitHub issue using the template below. UI does not edit the contract or invent a local type in the meantime.
2. **Decide.** CORE accepts it, or proposes something else. A breaking change needs a yes from both.
3. **Change.** CORE updates, in one pull request: the schema or interface, the mocks and fixtures, the tests, the documentation, and `CONTRACT_CHANGELOG.md`.
4. **Adopt.** Once merged, UI merges `main` into its branch.

```
CONTRACT CHANGE REQUEST
Current interface:
Requested change:
Reason:
Required fields:
Backward compatibility:
Affected screens:
```

**Not breaking:** a new optional field, a new service method.

**Breaking:** removing or renaming anything, making an optional field required, adding a required field, and adding a value to an enum, because screens may handle every value by name.

## Adding a feature safely

1. Agree on the contract change and merge it, mocks included.
2. UI builds the screen on the mocks while CORE builds the real service.
3. CORE switches that service in `apps/mobile/src/services.ts`.
