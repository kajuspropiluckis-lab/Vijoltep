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

- Branch from `main`: `core/<topic>` or `ui/<topic>`.
- Merge through a pull request. Nobody commits to `main` directly.
- Keep branches short. Merge `main` into yours before opening a pull request.
- Run `bun run check` before every pull request.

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
