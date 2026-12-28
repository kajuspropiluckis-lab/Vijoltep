import { z } from 'zod';
import { calendarDateSchema, idSchema, positiveQuantitySchema } from './common';
import { nutritionSnapshotSchema } from './nutrition';

export const recipeIngredientSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  /** null = no fixed amount, such as "to taste". */
  quantity: positiveQuantitySchema.nullable(),
  isOptional: z.boolean()
});

export const recipeSchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  imageUrl: z.url().nullable(),
  servings: z.int().positive(),
  preparationMinutes: z.int().positive(),
  ingredients: z.array(recipeIngredientSchema).min(1),
  steps: z.array(z.string().min(1)).min(1),
  nutritionPerServing: nutritionSnapshotSchema.nullable()
});

export const availableIngredientSchema = z.object({
  ingredientId: idSchema,
  pantryItemIds: z.array(idSchema).min(1)
});

export const missingIngredientSchema = z.object({
  ingredientId: idSchema,
  /** How much to buy. null when the recipe gives no fixed amount. */
  missingQuantity: positiveQuantitySchema.nullable()
});

export const expiringIngredientSchema = z.object({
  pantryItemId: idSchema,
  effectiveDate: calendarDateSchema,
  /** Never negative: food past its date is not a reason to recommend a recipe. */
  daysRemaining: z.int().nonnegative()
});

export const recommendationReasonSchema = z.enum([
  'usesExpiringItems',
  'allIngredientsAvailable',
  'fewIngredientsMissing'
]);

/** Services return recommendations best first. */
export const recipeRecommendationSchema = z
  .object({
    recipe: recipeSchema,
    /** An ingredient that is only partly in stock appears in both lists. */
    availableIngredients: z.array(availableIngredientSchema),
    missingIngredients: z.array(missingIngredientSchema),
    /** Soonest first. */
    expiringIngredients: z.array(expiringIngredientSchema),
    reasons: z.array(recommendationReasonSchema).min(1)
  })
  .superRefine((recommendation, ctx) => {
    const addIssue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    const { availableIngredients, expiringIngredients, missingIngredients, reasons } = recommendation;

    const recipeIds = new Set(recommendation.recipe.ingredients.map((ingredient) => ingredient.id));
    const listedIds = new Set([...availableIngredients, ...missingIngredients].map((entry) => entry.ingredientId));
    if (recipeIds.size !== listedIds.size || [...recipeIds].some((id) => !listedIds.has(id))) {
      addIssue('missingIngredients', 'Every recipe ingredient must be listed as available or missing, and no others.');
    }

    const usedItemIds = new Set(availableIngredients.flatMap((entry) => entry.pantryItemIds));
    if (expiringIngredients.some((entry) => !usedItemIds.has(entry.pantryItemId))) {
      addIssue('expiringIngredients', 'An expiring package must be one the recipe uses.');
    }
    if (reasons.includes('usesExpiringItems') !== expiringIngredients.length > 0) {
      addIssue('reasons', 'usesExpiringItems is given exactly when expiringIngredients is not empty.');
    }
    if (reasons.includes('allIngredientsAvailable') && missingIngredients.length > 0) {
      addIssue('reasons', 'allIngredientsAvailable cannot be given while something is missing.');
    }
  });

export type RecipeIngredient = z.infer<typeof recipeIngredientSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
export type RecommendationReason = z.infer<typeof recommendationReasonSchema>;
export type RecipeRecommendation = z.infer<typeof recipeRecommendationSchema>;
