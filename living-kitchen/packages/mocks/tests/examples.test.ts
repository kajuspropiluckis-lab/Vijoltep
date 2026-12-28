// Integration examples. Each uses only the shared interfaces, so it shows how a screen should call them.
import { expect, test } from 'bun:test';
import { createMockServices, mockNow, mockToday, unknownYogurtBarcode } from '../src';
import { dataOf } from './helpers';

test('Example A: three packages of one barcode keep their own quantity, date and opening state', async () => {
  const { catalog, expiry, pantry } = createMockServices();

  const packages = dataOf(await pantry.getPantryItems({ productId: 'product-milk' }));
  const product = dataOf(await catalog.getProduct('product-milk'));
  const statuses = dataOf(await expiry.getExpiryStatuses(packages.map((item) => item.id)));

  expect(product.barcode).toBe('2000000000015');
  expect(packages.map((item) => [item.remainingQuantity.amount, item.expiryDate, item.openingStatus])).toEqual([
    [1000, '2027-01-12', 'unopened'],
    [350, '2027-01-04', 'opened'],
    [800, '2026-12-26', 'opened']
  ]);
  // The second carton is limited by how long milk keeps once opened, not by its printed date.
  expect(statuses.map((entry) => [entry.status, entry.limitedBy, entry.daysRemaining])).toEqual([
    ['fresh', 'printedDate', 15],
    ['expiringSoon', 'openedShelfLife', 1],
    ['pastUseBy', 'printedDate', -2]
  ]);
});

test('Example B: a scanned product with verified nutrition is confirmed into the pantry once', async () => {
  const { pantry, scanning } = createMockServices();
  const before = dataOf(await pantry.getPantryItems());

  const session = dataOf(await scanning.scanProduct({ barcode: '2000000000015', images: [] }));
  if (session.match.status !== 'matched') throw new Error('Expected a match');
  expect(session.match.product.nutrition?.provenance.verificationStatus).toBe('verified');
  // The product is already at home, so the screen asks whether this is one of those packages.
  expect(session.existingPantryItemIds).toEqual(['item-milk-1', 'item-milk-2', 'item-milk-3']);
  expect(dataOf(await pantry.getPantryItems())).toEqual(before);

  const input = {
    scanSessionId: session.id,
    decision: {
      kind: 'addPackage',
      product: { kind: 'existing', productId: session.match.product.id },
      originalQuantity: { amount: 1000, unit: 'ml' },
      expiryDate: '2027-01-20',
      expiryType: 'useBy',
      storageState: 'refrigerated'
    }
  } as const;
  const first = dataOf(await scanning.confirmProduct(input));
  const doubleTap = dataOf(await scanning.confirmProduct(input));

  expect(doubleTap.pantryItem.id).toBe(first.pantryItem.id);
  expect(dataOf(await pantry.getPantryItems())).toHaveLength(before.length + 1);
});

test('Example B2: scanning a package that is already in the pantry adds nothing', async () => {
  const { pantry, scanning } = createMockServices();
  const before = dataOf(await pantry.getPantryItems());

  const session = dataOf(await scanning.scanProduct({ barcode: '2000000000015', images: [] }));
  const { pantryItem } = dataOf(
    await scanning.confirmProduct({
      scanSessionId: session.id,
      decision: { kind: 'useExistingPackage', pantryItemId: 'item-milk-1' }
    })
  );

  expect(pantryItem.id).toBe('item-milk-1');
  expect(dataOf(await pantry.getPantryItems())).toEqual(before);
});

test('Example C: a half-read label waits for the user, and gaps stay unknown', async () => {
  const { catalog, scanning } = createMockServices();

  const session = dataOf(
    await scanning.scanProduct({ barcode: unknownYogurtBarcode, images: [{ uri: 'file:///label.jpg', shows: 'nutrition' }] })
  );
  expect(session.status).toBe('awaitingConfirmation');
  expect(session.requiredConfirmations).toEqual(['product', 'nutrition', 'expiryDate', 'expiryType']);
  expect(session.ocr?.nutrients.sugarsG).toEqual({ value: null, rawText: '3,? g', confidence: 0.2 });
  expect(session.expiryDateCandidates.map((candidate) => candidate.type)).toEqual([null, null]);

  // The user corrects the name, fills in sugars and picks a date. Salt is not on the label.
  const { pantryItem } = dataOf(
    await scanning.confirmProduct({
      scanSessionId: session.id,
      decision: {
        kind: 'addPackage',
        product: {
          kind: 'new',
          product: {
            barcode: unknownYogurtBarcode,
            name: 'Greek yogurt',
            brand: null,
            packageSize: { amount: 400, unit: 'g' },
            ingredients: null,
            allergens: null,
            nutrition: {
              basis: 'per100g',
              nutrients: {
                caloriesKcal: 97,
                proteinG: 9,
                carbohydratesG: 3.8,
                fatG: 5,
                saturatedFatG: null,
                sugarsG: 3.6,
                fibreG: null,
                saltG: null
              }
            }
          }
        },
        originalQuantity: { amount: 400, unit: 'g' },
        expiryDate: '2027-01-08',
        expiryType: 'useBy',
        storageState: 'refrigerated'
      }
    })
  );

  const product = dataOf(await catalog.getProduct(pantryItem.productId));
  expect(product.nutrition?.nutrients.saltG).toBeNull();
  expect(product.nutrition?.provenance.verificationStatus).toBe('userConfirmed');
});

test('Example D: eating lowers one package and enters nutrition history, even when the request is sent twice', async () => {
  const { consumption, nutrition, pantry } = createMockServices();
  const before = dataOf(await nutrition.getDailyNutrition(mockToday));
  const quantity = { amount: 200, unit: 'ml' } as const;

  const preview = dataOf(await nutrition.previewNutrition('item-milk-1', quantity));
  const input = {
    requestId: 'tap-1',
    pantryItemId: 'item-milk-1',
    quantity,
    meal: { type: 'snack', recipeId: null },
    consumedAt: mockNow,
    consumedOn: mockToday
  } as const;
  const { event, pantryItem } = dataOf(await consumption.consumePantryItem(input));
  const retried = dataOf(await consumption.consumePantryItem(input));

  expect(event.nutrition).toEqual(preview);
  expect(retried.event).toEqual(event);
  expect(pantryItem.remainingQuantity).toEqual({ amount: 800, unit: 'ml' });
  expect(pantryItem.openedAt).toBe(mockNow);

  const milk = dataOf(await pantry.getPantryItems({ productId: 'product-milk' }));
  expect(milk.map((item) => item.remainingQuantity.amount)).toEqual([800, 350, 800]);

  const after = dataOf(await nutrition.getDailyNutrition(mockToday));
  expect([before.totals.caloriesKcal, after.totals.caloriesKcal]).toEqual([104, 208]);
  expect(after.consumptionEventIds).toEqual(['event-1', event.id]);
});

test('Example E: the recipe that saves food expiring tomorrow comes first', async () => {
  const { expiry, recipes } = createMockServices();

  const [first] = dataOf(await recipes.getRecipeRecommendations());
  const [expiring] = first?.expiringIngredients ?? [];
  if (!first || !expiring) throw new Error('Expected a recipe with an expiring ingredient');

  expect(first.reasons).toContain('usesExpiringItems');
  expect(first.missingIngredients.map((entry) => entry.ingredientId)).toEqual(['onion', 'basil']);
  const status = dataOf(await expiry.getExpiryStatus(expiring.pantryItemId));
  expect([status.effectiveDate, status.daysRemaining]).toEqual([expiring.effectiveDate, expiring.daysRemaining]);
});
