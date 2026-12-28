import { describe, expect, test } from 'bun:test';
import {
  barcodeSchema,
  calendarDateSchema,
  consumePantryItemInputSchema,
  consumptionEventSchema,
  dailyNutritionSchema,
  expiryAssessmentSchema,
  notificationPreferencesSchema,
  notificationSchema,
  nutrientKeySchema,
  nutrientsSchema,
  nutritionFactsSchema,
  ocrExtractionSchema,
  productCatalogEntrySchema,
  provenanceSchema,
  recipeRecommendationSchema,
  scanProductInputSchema,
  scanSessionSchema,
  timestampSchema
} from '../src';
import { estimated, issuePaths, nutrients, verified } from './helpers';

const timestamp = '2026-12-28T09:00:00.000Z';

describe('dates', () => {
  test('a calendar date stays the same text', () => {
    expect(calendarDateSchema.parse('2027-01-01')).toBe('2027-01-01');
  });

  test.each(['2027-02-30', '12/01/2027', '2027-01-12T00:00:00.000Z', '2027-1-2'])('rejects calendar date %s', (date) => {
    expect(calendarDateSchema.safeParse(date).success).toBe(false);
  });

  test.each(['2026-12-28', '2026-12-28T09:00:00', '2026-12-28T09:00:00+02:00'])('rejects timestamp %s', (value) => {
    expect(timestampSchema.safeParse(value).success).toBe(false);
  });
});

describe('provenance', () => {
  test.each([
    ['estimate', 'verified'],
    ['estimate', 'userConfirmed'],
    ['ocr', 'verified'],
    ['user', 'verified'],
    ['manufacturer', 'estimated']
  ])('%s data cannot be %s', (source, verificationStatus) => {
    expect(issuePaths(provenanceSchema, { source, confidence: 1, verificationStatus })).toEqual(['verificationStatus']);
  });

  test.each([-0.1, 1.1])('rejects confidence %p', (confidence) => {
    expect(issuePaths(provenanceSchema, { ...verified, confidence })).toEqual(['confidence']);
  });
});

describe('nutrition', () => {
  test.each(nutrientKeySchema.options)('a missing %s is an error, and null stays null', (key) => {
    expect(issuePaths(nutrientsSchema, { ...nutrients, [key]: undefined })).toEqual([key]);
    expect(nutrientsSchema.parse({ ...nutrients, [key]: null })[key]).toBeNull();
  });

  test('facts need provenance and a known basis', () => {
    expect(issuePaths(nutritionFactsSchema, { basis: 'per100g', nutrients })).toEqual(['provenance']);
    expect(issuePaths(nutritionFactsSchema, { basis: 'perPack', nutrients, provenance: verified })).toEqual(['basis']);
  });

  test('a daily total that is unknown must be listed as incomplete', () => {
    const day = {
      date: '2026-12-28',
      totals: { ...nutrients, saltG: null },
      incompleteNutrients: ['saltG'],
      verificationStatus: 'verified',
      consumptionEventIds: ['event-1']
    };
    expect(issuePaths(dailyNutritionSchema, day)).toEqual([]);
    expect(issuePaths(dailyNutritionSchema, { ...day, incompleteNutrients: [] })).toEqual(['incompleteNutrients']);
  });
});

describe('product catalog', () => {
  const product = {
    id: 'product-1',
    barcode: null,
    name: 'Rice',
    brand: null,
    packageSize: null,
    ingredients: null,
    allergens: null,
    nutrition: null,
    provenance: verified,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  test('unknown details are null, never left out', () => {
    expect(issuePaths(productCatalogEntrySchema, product)).toEqual([]);
    expect(issuePaths(productCatalogEntrySchema, { ...product, allergens: undefined })).toEqual(['allergens']);
  });

  test('unknown allergens and no allergens stay different', () => {
    expect(productCatalogEntrySchema.parse(product).allergens).toBeNull();
    expect(productCatalogEntrySchema.parse({ ...product, allergens: [] }).allergens).toEqual([]);
  });

  // The usual textbook examples of each format.
  test.each(['4006381333931', '96385074', '036000291452', '10614141000415'])('accepts barcode %s', (barcode) => {
    expect(barcodeSchema.safeParse(barcode).success).toBe(true);
  });

  test('both ways of writing one barcode become the same text', () => {
    expect(barcodeSchema.parse('036000291452')).toBe('0036000291452');
    expect(barcodeSchema.parse('0036000291452')).toBe('0036000291452');
  });

  test.each(['4006381333932', '123', '40063813339311', 'ABCDEFGH'])('rejects barcode %s', (barcode) => {
    expect(barcodeSchema.safeParse(barcode).success).toBe(false);
  });
});

describe('expiry', () => {
  const fresh = {
    pantryItemId: 'item-1',
    expiryDate: '2027-01-12',
    expiryType: 'useBy',
    storageState: 'refrigerated',
    limitedBy: 'printedDate',
    effectiveDate: '2027-01-12',
    status: 'fresh',
    daysRemaining: 15,
    assessedOn: '2026-12-28',
    provenance: verified
  };
  const past = { ...fresh, assessedOn: '2027-01-13', daysRemaining: -1 };
  const paths = (input: unknown) => issuePaths(expiryAssessmentSchema, input);

  test.each([
    ['fresh', fresh],
    ['expiring today', { ...fresh, assessedOn: '2027-01-12', daysRemaining: 0, status: 'expiresToday' }],
    ['past use-by', { ...past, status: 'pastUseBy' }],
    ['past best-before', { ...past, expiryType: 'bestBefore', status: 'pastBestBefore' }],
    [
      'past its opened shelf life',
      {
        ...fresh,
        limitedBy: 'openedShelfLife',
        effectiveDate: '2026-12-27',
        daysRemaining: -1,
        status: 'pastOpenedShelfLife'
      }
    ],
    ['across a clock change', { ...fresh, assessedOn: '2027-03-27', expiryDate: '2027-03-29', effectiveDate: '2027-03-29', daysRemaining: 2 }]
  ])('accepts an assessment %s', (_name, assessment) => {
    expect(paths(assessment)).toEqual([]);
  });

  test.each([
    ['best-before food called past use-by', { ...past, expiryType: 'bestBefore', status: 'pastUseBy' }, 'status'],
    ['past food called fresh', { ...past, status: 'fresh' }, 'status'],
    ['a wrong day count', { ...fresh, daysRemaining: 14 }, 'daysRemaining'],
    ['a printed limit on another date', { ...fresh, effectiveDate: '2027-01-11', daysRemaining: 14 }, 'effectiveDate'],
    [
      'opening that extends the printed date',
      { ...fresh, limitedBy: 'openedShelfLife', effectiveDate: '2027-01-13', daysRemaining: 16 },
      'effectiveDate'
    ]
  ])('rejects %s', (_name, assessment, path) => {
    expect(paths(assessment)).toEqual([path]);
  });
});

describe('scanning', () => {
  const session = {
    id: 'scan-1',
    ownerId: 'user-1',
    status: 'awaitingConfirmation',
    barcode: null,
    ocr: null,
    match: { status: 'notFound' },
    expiryDateCandidates: [],
    requiredConfirmations: ['product'],
    existingPantryItemIds: [],
    pantryItemId: null,
    errors: [],
    createdAt: timestamp,
    updatedAt: timestamp
  };
  const paths = (input: unknown) => issuePaths(scanSessionSchema, input);

  test('only a confirmed session has a package', () => {
    expect(paths(session)).toEqual([]);
    expect(paths({ ...session, status: 'confirmed', pantryItemId: 'item-1' })).toEqual([]);
    expect(paths({ ...session, status: 'confirmed' })).toEqual(['pantryItemId']);
    expect(paths({ ...session, pantryItemId: 'item-1' })).toEqual(['pantryItemId']);
  });

  test('a failed session gives a reason', () => {
    expect(paths({ ...session, status: 'failed' })).toEqual(['errors']);
    expect(paths({ ...session, status: 'failed', errors: [{ code: 'labelUnreadable', message: '' }] })).toEqual([]);
  });

  test('every OCR field carries its own confidence', () => {
    expect(issuePaths(ocrExtractionSchema.shape.productName, { value: 'Milk', rawText: 'MILK' })).toEqual(['confidence']);
    expect(issuePaths(ocrExtractionSchema.shape.nutrients.shape.saltG, { value: 1, rawText: '1 g' })).toEqual([
      'confidence'
    ]);
  });

  test('a scan needs a barcode or an image', () => {
    expect(issuePaths(scanProductInputSchema, { images: [] })).toEqual(['images']);
    expect(issuePaths(scanProductInputSchema, { barcode: '96385074', images: [] })).toEqual([]);
  });
});

describe('consumption', () => {
  const input = {
    requestId: 'request-1',
    pantryItemId: 'item-1',
    quantity: { amount: 200, unit: 'ml' },
    meal: null,
    consumedAt: timestamp,
    consumedOn: '2026-12-28'
  };
  const event = { ...input, id: 'event-1', ownerId: 'user-1', productId: 'product-1', nutrition: null, createdAt: timestamp };

  test('an event names its physical package', () => {
    expect(issuePaths(consumptionEventSchema, event)).toEqual([]);
    expect(issuePaths(consumptionEventSchema, { ...event, pantryItemId: undefined })).toEqual(['pantryItemId']);
  });

  test('nothing eaten is not an event', () => {
    expect(issuePaths(consumePantryItemInputSchema, { ...input, quantity: { amount: 0, unit: 'ml' } })).toEqual([
      'quantity.amount'
    ]);
  });
});

describe('recipes', () => {
  const recommendation = {
    recipe: {
      id: 'recipe-1',
      title: 'Boiled rice',
      imageUrl: null,
      servings: 2,
      preparationMinutes: 20,
      ingredients: [{ id: 'rice', name: 'Rice', quantity: { amount: 150, unit: 'g' }, isOptional: false }],
      steps: ['Boil the rice.'],
      nutritionPerServing: { nutrients, provenance: estimated }
    },
    availableIngredients: [{ ingredientId: 'rice', pantryItemIds: ['item-1'] }],
    missingIngredients: [],
    expiringIngredients: [{ pantryItemId: 'item-1', effectiveDate: '2026-12-29', daysRemaining: 1 }],
    reasons: ['usesExpiringItems']
  };

  test('accepts a consistent recommendation', () => {
    expect(issuePaths(recipeRecommendationSchema, recommendation)).toEqual([]);
  });

  test.each([
    ['an ingredient that is in neither list', { availableIngredients: [], expiringIngredients: [], reasons: ['fewIngredientsMissing'] }, 'missingIngredients'],
    ['a package the recipe does not use', { expiringIngredients: [{ pantryItemId: 'item-9', effectiveDate: '2026-12-29', daysRemaining: 1 }] }, 'expiringIngredients'],
    ['food past its date', { expiringIngredients: [{ pantryItemId: 'item-1', effectiveDate: '2026-12-27', daysRemaining: -1 }] }, 'expiringIngredients.0.daysRemaining'],
    ['an expiry reason with nothing expiring', { expiringIngredients: [] }, 'reasons'],
    ['"all available" while something is missing', { missingIngredients: [{ ingredientId: 'rice', missingQuantity: null }], reasons: ['usesExpiringItems', 'allIngredientsAvailable'] }, 'reasons']
  ])('rejects %s', (_name, change, path) => {
    expect(issuePaths(recipeRecommendationSchema, { ...recommendation, ...change })).toEqual([path]);
  });
});

describe('notifications', () => {
  const notification = {
    id: 'notification-1',
    ownerId: 'user-1',
    type: 'useByApproaching',
    productId: 'product-1',
    pantryItemId: 'item-1',
    triggerDate: '2026-12-28',
    scheduledFor: timestamp,
    schedulingState: 'scheduled',
    deliveryState: 'notSent',
    createdAt: timestamp
  };
  const preferences = {
    isEnabled: true,
    enabledTypes: ['useByApproaching'],
    useByLeadDays: 1,
    bestBeforeLeadDays: 3,
    deliveryTime: '09:00',
    quietHours: { start: '22:00', end: '07:00' },
    timeZone: 'Europe/Vilnius'
  };

  test.each([
    ['an expiry notice without a package', { pantryItemId: null }, 'pantryItemId'],
    ['scheduled without a time', { scheduledFor: null }, 'scheduledFor'],
    ['delivered but never scheduled', { schedulingState: 'cancelled', deliveryState: 'delivered' }, 'deliveryState']
  ])('rejects %s', (_name, change, path) => {
    expect(issuePaths(notificationSchema, notification)).toEqual([]);
    expect(issuePaths(notificationSchema, { ...notification, ...change })).toEqual([path]);
  });

  test.each([
    ['quiet hours of no length', { quietHours: { start: '22:00', end: '22:00' } }, 'quietHours.end'],
    ['an impossible time', { deliveryTime: '24:00' }, 'deliveryTime'],
    ['negative lead days', { useByLeadDays: -1 }, 'useByLeadDays']
  ])('rejects %s', (_name, change, path) => {
    expect(issuePaths(notificationPreferencesSchema, preferences)).toEqual([]);
    expect(issuePaths(notificationPreferencesSchema, { ...preferences, ...change })).toEqual([path]);
  });
});
