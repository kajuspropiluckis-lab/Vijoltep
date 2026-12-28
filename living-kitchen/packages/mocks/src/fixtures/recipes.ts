import type { RecipeRecommendation } from '@living-kitchen/contracts';

/** Best first. Fixed answers: they do not change when the mock pantry does. */
export const recipeRecommendationFixtures: RecipeRecommendation[] = [
  // Example E: comes first because the chicken must be used by tomorrow.
  {
    recipe: {
      id: 'recipe-chicken-rice',
      title: 'Tomato chicken with rice',
      imageUrl: null,
      servings: 2,
      preparationMinutes: 35,
      ingredients: [
        { id: 'chicken', name: 'Chicken breast', quantity: { amount: 400, unit: 'g' }, isOptional: false },
        { id: 'tomatoes', name: 'Chopped tomatoes', quantity: { amount: 400, unit: 'g' }, isOptional: false },
        { id: 'rice', name: 'Rice', quantity: { amount: 150, unit: 'g' }, isOptional: false },
        { id: 'onion', name: 'Onion', quantity: { amount: 1, unit: 'pcs' }, isOptional: false },
        { id: 'basil', name: 'Fresh basil', quantity: null, isOptional: true }
      ],
      steps: ['Fry the onion and chicken.', 'Add the tomatoes and simmer for 15 minutes.', 'Serve with boiled rice.'],
      nutritionPerServing: {
        nutrients: {
          caloriesKcal: 520,
          proteinG: 54,
          carbohydratesG: 67,
          fatG: 4,
          saturatedFatG: null,
          sugarsG: null,
          fibreG: null,
          saltG: null
        },
        provenance: { source: 'estimate', confidence: 0.6, verificationStatus: 'estimated' }
      }
    },
    availableIngredients: [
      { ingredientId: 'chicken', pantryItemIds: ['item-chicken-1'] },
      { ingredientId: 'tomatoes', pantryItemIds: ['item-tomatoes-1'] },
      { ingredientId: 'rice', pantryItemIds: ['item-rice-1'] }
    ],
    missingIngredients: [
      { ingredientId: 'onion', missingQuantity: { amount: 1, unit: 'pcs' } },
      { ingredientId: 'basil', missingQuantity: null }
    ],
    expiringIngredients: [{ pantryItemId: 'item-chicken-1', effectiveDate: '2026-12-29', daysRemaining: 1 }],
    reasons: ['usesExpiringItems', 'fewIngredientsMissing']
  },
  {
    recipe: {
      id: 'recipe-rice-pudding',
      title: 'Rice pudding',
      imageUrl: null,
      servings: 4,
      preparationMinutes: 45,
      ingredients: [
        { id: 'rice', name: 'Rice', quantity: { amount: 150, unit: 'g' }, isOptional: false },
        { id: 'milk', name: 'Milk', quantity: { amount: 800, unit: 'ml' }, isOptional: false }
      ],
      steps: ['Simmer the rice in the milk until soft, stirring often.'],
      nutritionPerServing: null
    },
    availableIngredients: [
      { ingredientId: 'rice', pantryItemIds: ['item-rice-1'] },
      { ingredientId: 'milk', pantryItemIds: ['item-milk-1'] }
    ],
    missingIngredients: [],
    expiringIngredients: [],
    reasons: ['allIngredientsAvailable']
  }
];
