import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { join } from 'node:path';
import { services } from '../apps/mobile/src/services';

const root = join(import.meta.dir, '..');

/** Modules imported by the matching files, as [file, module]. */
async function importsOf(pattern: string): Promise<[string, string][]> {
  const found: [string, string][] = [];
  for (const path of new Glob(pattern).scanSync(root)) {
    const file = path.replaceAll('\\', '/');
    if (file.includes('node_modules/')) continue;
    const code = await Bun.file(join(root, file)).text();
    for (const match of code.matchAll(/^(?:import|export)\s(?:[^'"`;]*\sfrom\s)?['"]([^'"]+)['"]/gm)) found.push([file, match[1] ?? '']);
  }
  return found;
}

test('CORE, mocks and the app resolve to one copy of the contracts', () => {
  const resolved = ['packages/core', 'packages/mocks', 'apps/mobile'].map((folder) =>
    Bun.resolveSync('@living-kitchen/contracts', join(root, folder)).replaceAll('\\', '/')
  );
  expect(new Set(resolved).size).toBe(1);
  expect(resolved[0]).toEndWith('packages/contracts/src/index.ts');
});

test('the app reaches CORE and the mocks only through src/services.ts', async () => {
  const imports = await importsOf('apps/mobile/**/*.{ts,tsx}');
  const direct = imports.filter(([, module]) => /^@living-kitchen\/(core|mocks)/.test(module) || module.includes('packages/'));
  expect(new Set(direct.map(([file]) => file))).toEqual(new Set(['apps/mobile/src/services.ts']));
});

test('contracts depend only on zod, and CORE never uses the mocks', async () => {
  const contracts = await importsOf('packages/contracts/src/**/*.ts');
  expect(contracts.filter(([, module]) => !module.startsWith('./') && module !== 'zod')).toEqual([]);
  const core = await importsOf('packages/core/**/*.ts');
  expect(core.filter(([, module]) => module.includes('mocks'))).toEqual([]);
});

test('the app gets working services', async () => {
  const result = await services.pantry.getPantryItems();
  expect(result.ok && result.data.length).toBeGreaterThan(0);
});
