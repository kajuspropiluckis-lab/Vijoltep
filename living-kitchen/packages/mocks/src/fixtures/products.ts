import type { ProductCatalogEntry, Provenance } from '@living-kitchen/contracts';

// Barcodes start with 200, a range reserved for in-store use, so they match no real product.

const verified: Provenance = { source: 'manufacturer', confidence: 1, verificationStatus: 'verified' };
const unverified: Provenance = { source: 'openDatabase', confidence: 0.8, verificationStatus: 'unverified' };
const estimated: Provenance = { source: 'estimate', confidence: 0.5, verificationStatus: 'estimated' };

const createdAt = '2026-12-01T08:00:00.000Z';
const updatedAt = createdAt;

export const productFixtures = {
  /** Example B: verified nutrition. */
  milk: {
    id: 'product-milk',
    barcode: '2000000000015',
    name: 'Milk 2.5%',
    brand: 'Test Dairy',
    packageSize: { amount: 1000, unit: 'ml' },
    ingredients: ['milk'],
    allergens: [{ allergen: 'milk', presence: 'contains' }],
    nutrition: {
      basis: 'per100ml',
      nutrients: {
        caloriesKcal: 52,
        proteinG: 3.3,
        carbohydratesG: 4.7,
        fatG: 2.5,
        saturatedFatG: 1.6,
        sugarsG: 4.7,
        fibreG: 0,
        saltG: 0.1
      },
      provenance: verified
    },
    provenance: verified,
    createdAt,
    updatedAt
  },
  chicken: {
    id: 'product-chicken',
    barcode: '2000000000022',
    name: 'Chicken breast fillet',
    brand: 'Test Farm',
    packageSize: { amount: 500, unit: 'g' },
    ingredients: ['chicken breast'],
    allergens: [],
    nutrition: {
      basis: 'per100g',
      nutrients: {
        caloriesKcal: 106,
        proteinG: 23,
        carbohydratesG: 0,
        fatG: 1.5,
        saturatedFatG: 0.4,
        sugarsG: 0,
        fibreG: 0,
        saltG: 0.2
      },
      provenance: unverified
    },
    provenance: unverified,
    createdAt,
    updatedAt
  },
  /** Fibre and salt are unknown, not zero. */
  tomatoes: {
    id: 'product-tomatoes',
    barcode: '2000000000046',
    name: 'Chopped tomatoes',
    brand: null,
    packageSize: { amount: 400, unit: 'g' },
    ingredients: ['tomatoes', 'tomato juice'],
    allergens: null,
    nutrition: {
      basis: 'per100g',
      nutrients: {
        caloriesKcal: 21,
        proteinG: 1.1,
        carbohydratesG: 3.4,
        fatG: 0.1,
        saturatedFatG: 0,
        sugarsG: 3.2,
        fibreG: null,
        saltG: null
      },
      provenance: unverified
    },
    provenance: unverified,
    createdAt,
    updatedAt
  },
  /** Loose product: no barcode, estimated nutrition. */
  rice: {
    id: 'product-rice',
    barcode: null,
    name: 'White rice',
    brand: null,
    packageSize: null,
    ingredients: ['rice'],
    allergens: null,
    nutrition: {
      basis: 'per100g',
      nutrients: {
        caloriesKcal: 350,
        proteinG: 7,
        carbohydratesG: 78,
        fatG: 0.6,
        saturatedFatG: null,
        sugarsG: null,
        fibreG: 1.3,
        saltG: 0
      },
      provenance: estimated
    },
    provenance: { source: 'user', confidence: 1, verificationStatus: 'userConfirmed' },
    createdAt,
    updatedAt
  },
  /** No nutrition data at all. */
  eggs: {
    id: 'product-eggs',
    barcode: '2000000000053',
    name: 'Free-range eggs M',
    brand: 'Test Farm',
    packageSize: { amount: 10, unit: 'pcs' },
    ingredients: ['eggs'],
    allergens: [{ allergen: 'eggs', presence: 'contains' }],
    nutrition: null,
    provenance: unverified,
    createdAt,
    updatedAt
  }
} satisfies Record<string, ProductCatalogEntry>;
