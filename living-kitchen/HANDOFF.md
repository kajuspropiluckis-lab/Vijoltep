# Handoff for the UI developer

You build the screens. CORE builds the logic behind them. You can start now: every service already works on mock data.

## Start

Work only inside the `living-kitchen/` folder.

You need [Bun](https://bun.sh) 1.4 or later.

```
cd living-kitchen
bun install
bun run check
bun run mobile
```

`bun run check` runs the type check and all tests.

## Your branch

Work only on the `ui` branch. Create it once, from `main`:

```
git fetch
git switch -c ui --no-track origin/main
git push -u origin ui
```

CORE works on the `core` branch. You can read it on GitHub to see what is coming, but do not commit to it or merge it into yours. Finished work reaches you through `main`. `docs/WORKSTREAMS.md` has the full rules.

## What exists

- **Contracts:** `packages/contracts`. All data types, validation schemas and service interfaces.
- **Mocks:** `packages/mocks`. Every service working in memory, with example data.
- **App shell:** `apps/mobile`. An empty Expo app wired to the mocks. Replace the placeholder in `App.tsx`.

There is no real backend, scanning or OCR yet.

## How to get data

```tsx
import { toLoadState, type PantryItem } from '@living-kitchen/contracts';
import { getToday, services } from './src/services';

const items = toLoadState(await services.pantry.getPantryItems());
const today = await services.nutrition.getDailyNutrition(getToday());
```

| For | Use |
| --- | --- |
| Scan and confirm | `services.scanning` |
| Product name, brand, ingredients | `services.catalog` |
| Packages at home | `services.pantry` |
| Freshness and days left | `services.expiry` |
| Daily and preview nutrition | `services.nutrition` |
| Recording food eaten | `services.consumption` |
| Recipes | `services.recipes` |
| Reminders and settings | `services.notifications` |

`packages/mocks/tests/examples.test.ts` shows complete flows, from scanning to recipes. `docs/API_CONTRACT.md` lists every method and error.

## Files

**You may change:** `apps/mobile/App.tsx`, `apps/mobile/index.ts`, `apps/mobile/assets/`, and everything in `apps/mobile/src/` except `services.ts`.

**Do not change:** `apps/mobile/src/services.ts`, `packages/`, `tests/`, `docs/`, any `package.json`, `bun.lock`, `tsconfig.json` or `app.json`. CORE owns these. Need a library? Ask CORE to add it.

## Rules that screens must follow

- Do not calculate nutrition, expiry or days left. Ask a service.
- Do not create your own version of a data type. Import it.
- Show `null` as unknown, never as 0. `allergens: null` is not "allergen free".
- Show `estimated` and `unverified` values as such.
- Word `pastUseBy` (safety) and `pastBestBefore` (quality) differently.
- Keep calendar dates as strings. `new Date('2027-01-12')` can show the wrong day.
- Import `core` and `mocks` nowhere. Use `src/services.ts`.

## Trying other states

To see empty, loading and error screens, change this line in `apps/mobile/src/services.ts` on your computer. Do not commit it.

```ts
createMockServices({ isEmpty: true });
createMockServices({ delayMs: 1500 });
createMockServices({ failures: { pantry: { getPantryItems: { code: 'offline', message: '' } } } });
```

Good to know about the mocks:

- Their date is always 2026-12-28. Use `getToday()`, not the device's date.
- Changes last until the app reloads.
- Barcode `2000000000015` is a known product with packages at home. `2000000000039` is an unknown product with a half-read label.
- Recipes and notifications are fixed lists. They do not react to changes in the pantry.
- "Expiring soon" and shelf life after opening use placeholder numbers.

## Need something changed?

Open a GitHub issue with the template in `docs/WORKSTREAMS.md`. CORE changes the contract and the mocks together. Keep working on something else rather than adding a local workaround.
