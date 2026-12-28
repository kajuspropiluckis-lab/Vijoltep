import { expect, test } from 'bun:test';
import { ok, pantryItemSchema, type Services } from '@living-kitchen/contracts';

test('CORE can build against the shared contracts', async () => {
  const catalog: Pick<Services['catalog'], 'getProducts'> = { getProducts: async () => ok([]) };
  expect(await catalog.getProducts([])).toEqual({ ok: true, data: [] });
  expect(pantryItemSchema.safeParse({}).success).toBe(false);
});
