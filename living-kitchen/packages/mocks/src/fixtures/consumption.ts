import type { ConsumptionEvent } from '@living-kitchen/contracts';
import { mockUserId } from './clock';

export const consumptionFixtures = {
  breakfastMilk: {
    id: 'event-1',
    requestId: 'request-1',
    ownerId: mockUserId,
    pantryItemId: 'item-milk-2',
    productId: 'product-milk',
    quantity: { amount: 200, unit: 'ml' },
    nutrition: {
      nutrients: {
        caloriesKcal: 104,
        proteinG: 6.6,
        carbohydratesG: 9.4,
        fatG: 5,
        saturatedFatG: 3.2,
        sugarsG: 9.4,
        fibreG: 0,
        saltG: 0.2
      },
      provenance: { source: 'manufacturer', confidence: 1, verificationStatus: 'verified' }
    },
    meal: { type: 'breakfast', recipeId: null },
    consumedAt: '2026-12-28T06:30:00.000Z',
    consumedOn: '2026-12-28',
    createdAt: '2026-12-28T06:30:05.000Z'
  }
} satisfies Record<string, ConsumptionEvent>;
