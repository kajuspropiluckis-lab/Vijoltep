import type { PantryItem, Provenance } from '@living-kitchen/contracts';
import { mockUserId } from './clock';

const userConfirmed: Provenance = { source: 'user', confidence: 1, verificationStatus: 'userConfirmed' };
const readByOcr: Provenance = { source: 'ocr', confidence: 0.94, verificationStatus: 'userConfirmed' };

export const pantryItemFixtures = {
  // Example A: three packages with one barcode, each with its own quantity, expiry date and opening state.
  milkUnopened: {
    id: 'item-milk-1',
    ownerId: mockUserId,
    productId: 'product-milk',
    originalQuantity: { amount: 1000, unit: 'ml' },
    remainingQuantity: { amount: 1000, unit: 'ml' },
    expiryDate: '2027-01-12',
    expiryType: 'useBy',
    expiryProvenance: readByOcr,
    openingStatus: 'unopened',
    storageState: 'refrigerated',
    createdAt: '2026-12-27T16:00:00.000Z',
    updatedAt: '2026-12-27T16:00:00.000Z'
  },
  milkOpened: {
    id: 'item-milk-2',
    ownerId: mockUserId,
    productId: 'product-milk',
    originalQuantity: { amount: 1000, unit: 'ml' },
    remainingQuantity: { amount: 350, unit: 'ml' },
    expiryDate: '2027-01-04',
    expiryType: 'useBy',
    expiryProvenance: readByOcr,
    openingStatus: 'opened',
    openedAt: '2026-12-26T07:30:00.000Z',
    openingHistory: [{ openedAt: '2026-12-26T07:30:00.000Z' }, { openedAt: '2026-12-27T07:10:00.000Z' }],
    storageState: 'refrigerated',
    createdAt: '2026-12-22T17:10:00.000Z',
    updatedAt: '2026-12-27T07:10:00.000Z'
  },
  milkPastUseBy: {
    id: 'item-milk-3',
    ownerId: mockUserId,
    productId: 'product-milk',
    originalQuantity: { amount: 1000, unit: 'ml' },
    remainingQuantity: { amount: 800, unit: 'ml' },
    expiryDate: '2026-12-26',
    expiryType: 'useBy',
    expiryProvenance: userConfirmed,
    openingStatus: 'opened',
    openedAt: '2026-12-25T08:00:00.000Z',
    storageState: 'refrigerated',
    createdAt: '2026-12-15T17:10:00.000Z',
    updatedAt: '2026-12-25T08:00:00.000Z'
  },
  chickenExpiringTomorrow: {
    id: 'item-chicken-1',
    ownerId: mockUserId,
    productId: 'product-chicken',
    originalQuantity: { amount: 500, unit: 'g' },
    remainingQuantity: { amount: 500, unit: 'g' },
    expiryDate: '2026-12-29',
    expiryType: 'useBy',
    expiryProvenance: userConfirmed,
    openingStatus: 'unopened',
    storageState: 'refrigerated',
    createdAt: '2026-12-27T16:05:00.000Z',
    updatedAt: '2026-12-27T16:05:00.000Z'
  },
  tomatoes: {
    id: 'item-tomatoes-1',
    ownerId: mockUserId,
    productId: 'product-tomatoes',
    originalQuantity: { amount: 400, unit: 'g' },
    remainingQuantity: { amount: 400, unit: 'g' },
    expiryDate: '2028-03-01',
    expiryType: 'bestBefore',
    expiryProvenance: readByOcr,
    openingStatus: 'unopened',
    storageState: 'ambient',
    createdAt: '2026-11-10T12:00:00.000Z',
    updatedAt: '2026-11-10T12:00:00.000Z'
  },
  /** Added already opened; nobody remembers when. */
  riceOpenedDateUnknown: {
    id: 'item-rice-1',
    ownerId: mockUserId,
    productId: 'product-rice',
    originalQuantity: { amount: 1000, unit: 'g' },
    remainingQuantity: { amount: 640.5, unit: 'g' },
    expiryDate: '2027-08-31',
    expiryType: 'bestBefore',
    expiryProvenance: userConfirmed,
    openingStatus: 'opened',
    storageState: 'ambient',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z'
  },
  eggsPastBestBefore: {
    id: 'item-eggs-1',
    ownerId: mockUserId,
    productId: 'product-eggs',
    originalQuantity: { amount: 10, unit: 'pcs' },
    remainingQuantity: { amount: 4, unit: 'pcs' },
    expiryDate: '2026-12-27',
    expiryType: 'bestBefore',
    expiryProvenance: userConfirmed,
    openingStatus: 'opened',
    openedAt: '2026-12-10T06:45:00.000Z',
    storageState: 'refrigerated',
    createdAt: '2026-12-09T15:00:00.000Z',
    updatedAt: '2026-12-24T06:45:00.000Z'
  },
  tomatoesUsedUp: {
    id: 'item-tomatoes-2',
    ownerId: mockUserId,
    productId: 'product-tomatoes',
    originalQuantity: { amount: 400, unit: 'g' },
    remainingQuantity: { amount: 0, unit: 'g' },
    expiryDate: '2027-11-01',
    expiryType: 'bestBefore',
    expiryProvenance: readByOcr,
    openingStatus: 'opened',
    openedAt: '2026-12-27T17:00:00.000Z',
    storageState: 'ambient',
    createdAt: '2026-11-10T12:00:00.000Z',
    updatedAt: '2026-12-27T17:00:00.000Z'
  }
} satisfies Record<string, PantryItem>;
