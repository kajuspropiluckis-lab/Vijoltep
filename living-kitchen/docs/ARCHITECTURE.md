# Architecture

```
living-kitchen/
  packages/
    contracts/   Zod schemas, types and service interfaces. Depends only on zod.
    core/        Real implementation of the services. Empty for now.
    mocks/       In-memory implementation of the services, plus fixtures.
  apps/
    mobile/      Expo app.
      src/services.ts   Chooses mocks or CORE. The only file that imports either.
  tests/         Checks on module boundaries and documentation.
  docs/
```

## How the parts talk

```
screen  ->  services (interface from contracts)  ->  mocks today, CORE later
```

1. A screen imports `services` from `apps/mobile/src/services.ts` and types from `@living-kitchen/contracts`.
2. It calls a method and gets a `Result`: data or a typed error.
3. CORE has already validated the data and done all calculations. The screen only displays them.

Switching from mocks to CORE changes `services.ts` and no screen. It can be done one service at a time:

```ts
export const services: Services = { ...createMockServices(), expiry: createExpiryService() };
```

Services replaced this way do not share data with the mocks. Replace services that depend on each other together, such as pantry, consumption, nutrition and expiry.

## Import rules

`tests/boundaries.test.ts` enforces these.

- `contracts` imports only `zod`.
- `core` imports `contracts`, never `mocks`.
- `apps/mobile` imports `core` and `mocks` only in `src/services.ts`.

## Choices

- **TypeScript source, no build step.** Packages export their `.ts` files. Expo, Bun and TypeScript all read them directly.
- **Types come from the Zod schemas**, so a type and its validation cannot differ.
- **Dates and times are strings.** They survive JSON, storage and the network unchanged.
- **Its own folder.** This repository also holds the Reta grandis website, which is published from the repository root. `living-kitchen/` is listed in `.assetsignore`, so it is not published with the site.
