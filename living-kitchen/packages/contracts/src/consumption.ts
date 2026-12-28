import { z } from 'zod';
import { calendarDateSchema, idSchema, positiveQuantitySchema, timestampSchema } from './common';
import { nutritionSnapshotSchema } from './nutrition';

export const mealTypeSchema = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);

export const mealSchema = z.object({
  type: mealTypeSchema,
  recipeId: idSchema.nullable()
});

/** A record of eating from one physical package. Never edited afterwards. */
export const consumptionEventSchema = z.object({
  id: idSchema,
  /** Chosen by the caller. Repeating it returns the same event instead of consuming twice. */
  requestId: idSchema,
  ownerId: idSchema,
  pantryItemId: idSchema,
  productId: idSchema,
  quantity: positiveQuantitySchema,
  /** Nutrition of `quantity` at that moment, so later catalog edits do not rewrite history. null = unknown. */
  nutrition: nutritionSnapshotSchema.nullable(),
  meal: mealSchema.nullable(),
  consumedAt: timestampSchema,
  /** The user's local calendar day. Daily nutrition is grouped by this, not by the UTC day. */
  consumedOn: calendarDateSchema,
  createdAt: timestampSchema
});

export type MealType = z.infer<typeof mealTypeSchema>;
export type Meal = z.infer<typeof mealSchema>;
export type ConsumptionEvent = z.infer<typeof consumptionEventSchema>;
