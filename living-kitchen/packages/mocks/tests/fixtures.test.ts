import { expect, test } from 'bun:test';
import {
  consumptionEventSchema,
  notificationPreferencesSchema,
  notificationSchema,
  pantryItemSchema,
  productCatalogEntrySchema,
  recipeRecommendationSchema,
  scanSessionSchema
} from '@living-kitchen/contracts';
import * as fixtures from '../src';

const products = Object.values(fixtures.productFixtures);
const items = Object.values(fixtures.pantryItemFixtures);

test.each([
  ['products', productCatalogEntrySchema, products],
  ['pantry items', pantryItemSchema, items],
  ['scans', scanSessionSchema, Object.values(fixtures.scanFixtures)],
  ['consumption events', consumptionEventSchema, Object.values(fixtures.consumptionFixtures)],
  ['recommendations', recipeRecommendationSchema, fixtures.recipeRecommendationFixtures],
  ['notifications', notificationSchema, fixtures.notificationFixtures],
  ['notification preferences', notificationPreferencesSchema, [fixtures.notificationPreferencesFixture]]
])('%s match the contract exactly', (_name, schema, records) => {
  for (const record of records) expect<unknown>(schema.parse(record)).toEqual(record);
});

test('fixtures only point at records that exist', () => {
  const productIds = new Set<string>(products.map((product) => product.id));
  const itemIds = new Set<string>(items.map((item) => item.id));
  const usedItemIds = [
    ...Object.values(fixtures.consumptionFixtures).map((event) => event.pantryItemId),
    ...fixtures.notificationFixtures.flatMap((notification) => notification.pantryItemId ?? []),
    ...fixtures.recipeRecommendationFixtures.flatMap((entry) =>
      entry.availableIngredients.flatMap((ingredient) => ingredient.pantryItemIds)
    )
  ];
  expect(items.map((item) => item.productId).filter((id) => !productIds.has(id))).toEqual([]);
  expect(usedItemIds.filter((id) => !itemIds.has(id))).toEqual([]);
});
