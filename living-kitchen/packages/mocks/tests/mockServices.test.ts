import { describe, expect, test } from 'bun:test';
import {
  consumptionEventSchema,
  dailyNutritionSchema,
  expiryAssessmentSchema,
  notificationPreferencesSchema,
  notificationSchema,
  nutritionSnapshotSchema,
  pantryItemSchema,
  productCatalogEntrySchema,
  recipeRecommendationSchema,
  resultSchema,
  scanSessionSchema,
  toLoadState
} from '@living-kitchen/contracts';
import { z } from 'zod';
import { createMockServices, mockNow, mockToday, notificationPreferencesFixture, pantryItemFixtures } from '../src';
import { dataOf, errorOf } from './helpers';

const milk = pantryItemFixtures.milkUnopened;
const ml = (amount: number) => ({ amount, unit: 'ml' }) as const;
const allItemIds = Object.values(pantryItemFixtures).map((item) => item.id);

const consumeInput = {
  requestId: 'request-x',
  pantryItemId: milk.id,
  quantity: ml(100),
  meal: null,
  consumedAt: mockNow,
  consumedOn: mockToday
};

test('every method answers with data that passes its schema', async () => {
  const services = createMockServices();
  const session = dataOf(await services.scanning.scanProduct({ barcode: '2000000000022', images: [] }));
  const other = dataOf(await services.scanning.scanProduct({ images: [{ uri: 'file:///a.jpg', shows: 'expiry' }] }));
  const confirmed = z.object({ session: scanSessionSchema, pantryItem: pantryItemSchema });
  const consumed = z.object({ event: consumptionEventSchema, pantryItem: pantryItemSchema });

  const answers: Record<string, Record<string, [z.ZodType, unknown]>> = {
    scanning: {
      scanProduct: [scanSessionSchema, await services.scanning.scanProduct({ scanSessionId: session.id, images: [{ uri: 'file:///b.jpg', shows: 'expiry' }] })],
      getScanSession: [scanSessionSchema, await services.scanning.getScanSession(session.id)],
      confirmProduct: [confirmed, await services.scanning.confirmProduct({ scanSessionId: session.id, decision: { kind: 'useExistingPackage', pantryItemId: 'item-chicken-1' } })],
      cancelScan: [scanSessionSchema, await services.scanning.cancelScan(other.id)]
    },
    catalog: {
      getProduct: [productCatalogEntrySchema, await services.catalog.getProduct('product-rice')],
      getProducts: [z.array(productCatalogEntrySchema).length(1), await services.catalog.getProducts(['product-rice', 'nope'])],
      searchProducts: [z.array(productCatalogEntrySchema).length(1), await services.catalog.searchProducts(' MILK ')]
    },
    pantry: {
      getPantryItems: [z.array(pantryItemSchema).length(allItemIds.length), await services.pantry.getPantryItems({ includeUsedUp: true })],
      getPantryItem: [pantryItemSchema, await services.pantry.getPantryItem(milk.id)],
      updatePantryQuantity: [pantryItemSchema, await services.pantry.updatePantryQuantity({ pantryItemId: milk.id, remainingQuantity: ml(900), expectedUpdatedAt: milk.updatedAt })],
      openPantryItem: [pantryItemSchema, await services.pantry.openPantryItem({ pantryItemId: milk.id, openedAt: mockNow })]
    },
    nutrition: {
      getDailyNutrition: [dailyNutritionSchema, await services.nutrition.getDailyNutrition(mockToday)],
      previewNutrition: [nutritionSnapshotSchema, await services.nutrition.previewNutrition(milk.id, ml(100))]
    },
    consumption: {
      consumePantryItem: [consumed, await services.consumption.consumePantryItem(consumeInput)],
      getConsumptionEvents: [z.array(consumptionEventSchema).length(2), await services.consumption.getConsumptionEvents({ from: mockToday, to: mockToday })]
    },
    expiry: {
      getExpiryStatus: [expiryAssessmentSchema, await services.expiry.getExpiryStatus(milk.id)],
      getExpiryStatuses: [z.array(expiryAssessmentSchema).length(allItemIds.length), await services.expiry.getExpiryStatuses([...allItemIds, 'nope'])]
    },
    recipes: {
      getRecipeRecommendations: [z.array(recipeRecommendationSchema).length(1), await services.recipes.getRecipeRecommendations({ maxPreparationMinutes: 40 })]
    },
    notifications: {
      getNotifications: [z.array(notificationSchema).min(1), await services.notifications.getNotifications()],
      getNotificationPreferences: [notificationPreferencesSchema, await services.notifications.getNotificationPreferences()],
      updateNotificationPreferences: [notificationPreferencesSchema, await services.notifications.updateNotificationPreferences(notificationPreferencesFixture)]
    }
  };

  // Fails when a method is added to the interface but not here.
  const methodNames = (group: object) => Object.entries(group).map(([name, methods]) => [name, Object.keys(methods)]);
  expect(methodNames(answers)).toEqual(methodNames(services));

  for (const [service, methods] of Object.entries(answers)) {
    for (const [method, [schema, answer]] of Object.entries(methods)) {
      const parsed = resultSchema(schema).safeParse(answer);
      expect([`${service}.${method}`, parsed.data?.ok, parsed.error?.issues]).toEqual([`${service}.${method}`, true, undefined]);
    }
  }
});

describe('screen states', () => {
  test('empty', async () => {
    const services = createMockServices({ isEmpty: true });
    expect(toLoadState(await services.pantry.getPantryItems())).toEqual({ status: 'empty' });
    expect(toLoadState(await services.recipes.getRecipeRecommendations())).toEqual({ status: 'empty' });
  });

  test('a day without food is zero, not unknown', async () => {
    const day = dataOf(await createMockServices({ isEmpty: true }).nutrition.getDailyNutrition(mockToday));
    expect([day.totals.caloriesKcal, day.incompleteNutrients, day.verificationStatus]).toEqual([0, [], null]);
  });

  test('forced errors reach only the chosen method', async () => {
    const services = createMockServices({
      failures: {
        pantry: { getPantryItems: { code: 'offline', message: 'No connection.' } },
        scanning: { scanProduct: { code: 'permission', message: 'Camera denied.', permission: 'camera' } }
      }
    });
    expect(errorOf(await services.pantry.getPantryItems()).code).toBe('offline');
    expect(errorOf(await services.scanning.scanProduct({ images: [] })).code).toBe('permission');
    expect(dataOf(await services.pantry.getPantryItem(milk.id)).id).toBe(milk.id);
  });

  test('loading', async () => {
    const started = Date.now();
    await createMockServices({ delayMs: 40 }).pantry.getPantryItems();
    expect(Date.now() - started).toBeGreaterThanOrEqual(35);
  });
});

describe('errors', () => {
  const services = createMockServices();
  const update = { pantryItemId: milk.id, remainingQuantity: ml(500), expectedUpdatedAt: milk.updatedAt };

  test.each([
    ['unknown item', () => services.pantry.getPantryItem('nope'), { code: 'notFound', entity: 'pantryItem' }],
    ['unknown product', () => services.catalog.getProduct('nope'), { code: 'notFound', entity: 'product' }],
    ['bad barcode', () => services.scanning.scanProduct({ barcode: '123', images: [] }), { code: 'validation' }],
    ['grams from a carton of milk', () => services.consumption.consumePantryItem({ ...consumeInput, quantity: { amount: 1, unit: 'g' } }), { code: 'validation' }],
    ['eating more than is left', () => services.consumption.consumePantryItem({ ...consumeInput, quantity: ml(1001) }), { code: 'conflict', reason: 'insufficientQuantity' }],
    ['outdated screen', () => services.pantry.updatePantryQuantity({ ...update, expectedUpdatedAt: mockNow }), { code: 'conflict', reason: 'staleData' }],
    ['more than the package held', () => services.pantry.updatePantryQuantity({ ...update, remainingQuantity: ml(1001) }), { code: 'validation' }],
    ['a timestamp where a day belongs', () => services.nutrition.getDailyNutrition(mockNow), { code: 'validation' }]
  ])('%s', async (_name, call, expected) => {
    expect(errorOf(await call())).toMatchObject(expected);
  });

  test('a cancelled scan cannot be confirmed', async () => {
    const session = dataOf(await services.scanning.scanProduct({ barcode: '2000000000015', images: [] }));
    await services.scanning.cancelScan(session.id);
    const decision = { kind: 'useExistingPackage', pantryItemId: milk.id } as const;
    expect(errorOf(await services.scanning.confirmProduct({ scanSessionId: session.id, decision }))).toMatchObject({
      code: 'conflict',
      reason: 'scanSessionClosed'
    });
  });
});

describe('data stays honest', () => {
  test('decimal amounts stay exact', async () => {
    const { consumption } = createMockServices();
    const eat = (requestId: string, amount: number) =>
      consumption.consumePantryItem({ ...consumeInput, requestId, pantryItemId: 'item-rice-1', quantity: { amount, unit: 'g' } });
    await eat('first', 0.1);
    expect(dataOf(await eat('second', 0.2)).pantryItem.remainingQuantity.amount).toBe(640.2);
  });

  test('a repeated request answers with the package it was about', async () => {
    const { consumption } = createMockServices();
    await consumption.consumePantryItem(consumeInput);
    const repeated = dataOf(await consumption.consumePantryItem({ ...consumeInput, pantryItemId: 'item-milk-2' }));
    expect([repeated.event.pantryItemId, repeated.pantryItem.id]).toEqual([milk.id, milk.id]);
  });

  test('one barcode cannot become two products', async () => {
    const { scanning } = createMockServices();
    const session = dataOf(await scanning.scanProduct({ barcode: '2000000000039', images: [] }));
    const product = { barcode: '2000000000015', name: 'Copy', brand: null, packageSize: null, ingredients: null, allergens: null, nutrition: null };
    const result = await scanning.confirmProduct({
      scanSessionId: session.id,
      decision: {
        kind: 'addPackage',
        product: { kind: 'new', product },
        originalQuantity: ml(1000),
        expiryDate: '2027-01-20',
        expiryType: 'useBy',
        storageState: 'refrigerated'
      }
    });
    expect(errorOf(result)).toMatchObject({ code: 'validation', issues: [{ path: 'decision.product.product.barcode' }] });
  });

  test('missing nutrition is null and makes the day incomplete', async () => {
    const { consumption, nutrition } = createMockServices();
    const eat = (pantryItemId: string, amount: number, unit: 'g' | 'pcs') =>
      consumption.consumePantryItem({ ...consumeInput, requestId: pantryItemId, pantryItemId, quantity: { amount, unit } });

    expect(dataOf(await eat('item-eggs-1', 2, 'pcs')).event.nutrition).toBeNull();
    expect(dataOf(await eat('item-tomatoes-1', 100, 'g')).event.nutrition?.nutrients.saltG).toBeNull();
    await eat('item-rice-1', 100, 'g');

    const day = dataOf(await nutrition.getDailyNutrition(mockToday));
    expect(day.incompleteNutrients).toContain('saltG');
    // Verified milk plus estimated rice makes an estimated day.
    expect(day.verificationStatus).toBe('estimated');
  });

  test('reopening keeps the first date, and an unknown date stays unknown', async () => {
    const { pantry } = createMockServices();
    const opened = pantryItemFixtures.milkOpened;
    const reopened = dataOf(await pantry.openPantryItem({ pantryItemId: opened.id, openedAt: mockNow }));
    expect(reopened.openedAt).toBe(opened.openedAt);
    expect(reopened.openingHistory).toHaveLength(3);

    const rice = dataOf(await pantry.openPantryItem({ pantryItemId: 'item-rice-1', openedAt: mockNow }));
    expect(rice.openedAt).toBeUndefined();
  });

  test('changing an answer does not change the mock', async () => {
    const { pantry } = createMockServices();
    dataOf(await pantry.getPantryItem(milk.id)).remainingQuantity.amount = 1;
    expect(dataOf(await pantry.getPantryItem(milk.id)).remainingQuantity.amount).toBe(1000);
  });
});
