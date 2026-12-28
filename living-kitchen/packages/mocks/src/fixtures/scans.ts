import type { ScanSession } from '@living-kitchen/contracts';
import { mockNow, mockUserId } from './clock';

const notRead = { value: null, rawText: null, confidence: 0 };

/** Scan this in the mocks to get `incompleteOcrScan`. */
export const unknownYogurtBarcode = '2000000000039';

export const scanFixtures = {
  /** Example C: an unknown product and a half-readable label. The user has to fill the gaps. */
  incompleteOcrScan: {
    id: 'scan-yogurt',
    ownerId: mockUserId,
    status: 'awaitingConfirmation',
    barcode: { barcode: unknownYogurtBarcode, confidence: 0.99 },
    ocr: {
      productName: { value: 'Greek yogurt', rawText: 'GREEK Y0GURT', confidence: 0.81 },
      brand: notRead,
      packageSize: { value: { amount: 400, unit: 'g' }, rawText: '400 g e', confidence: 0.95 },
      ingredients: notRead,
      nutritionBasis: { value: 'per100g', rawText: '100 g', confidence: 0.9 },
      nutrients: {
        caloriesKcal: { value: 97, rawText: '97 kcal', confidence: 0.92 },
        proteinG: { value: 9, rawText: '9,0 g', confidence: 0.88 },
        carbohydratesG: { value: 3.8, rawText: '3,8 g', confidence: 0.86 },
        fatG: { value: 5, rawText: '5,0 g', confidence: 0.9 },
        saturatedFatG: notRead,
        sugarsG: { value: null, rawText: '3,? g', confidence: 0.2 },
        fibreG: notRead,
        saltG: notRead
      }
    },
    match: { status: 'notFound' },
    expiryDateCandidates: [
      { date: '2027-01-08', type: null, rawText: '08.01.27', confidence: 0.72 },
      { date: '2027-08-01', type: null, rawText: '08.01.27', confidence: 0.21 }
    ],
    requiredConfirmations: ['product', 'nutrition', 'expiryDate', 'expiryType'],
    existingPantryItemIds: [],
    pantryItemId: null,
    errors: [],
    createdAt: mockNow,
    updatedAt: mockNow
  }
} satisfies Record<string, ScanSession>;
