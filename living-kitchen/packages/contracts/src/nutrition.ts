import { z } from 'zod';
import { calendarDateSchema, provenanceSchema, verificationStatusSchema } from './common';

/** null = unknown. The key is required, so a missing value can never pass as zero. */
const nutrientAmountSchema = z.number().nonnegative().nullable();

export const nutrientsSchema = z.object({
  caloriesKcal: nutrientAmountSchema,
  proteinG: nutrientAmountSchema,
  carbohydratesG: nutrientAmountSchema,
  fatG: nutrientAmountSchema,
  saturatedFatG: nutrientAmountSchema,
  sugarsG: nutrientAmountSchema,
  fibreG: nutrientAmountSchema,
  saltG: nutrientAmountSchema
});

export const nutrientKeySchema = nutrientsSchema.keyof();

export const nutritionBasisSchema = z.enum(['per100g', 'per100ml', 'perPiece']);

/** Nutrition as declared for a product. */
export const nutritionFactsSchema = z.object({
  basis: nutritionBasisSchema,
  nutrients: nutrientsSchema,
  provenance: provenanceSchema
});

/** Nutrition of one concrete amount: a consumed quantity or a recipe serving. */
export const nutritionSnapshotSchema = z.object({
  nutrients: nutrientsSchema,
  provenance: provenanceSchema
});

export const dailyNutritionSchema = z
  .object({
    date: calendarDateSchema,
    /** Sum of the known values. null when nothing is known for that nutrient. */
    totals: nutrientsSchema,
    /** Nutrients for which at least one event had no value, so the total is too low. */
    incompleteNutrients: z.array(nutrientKeySchema),
    /** The weakest status among the day's events. null when the day has no nutrition data. */
    verificationStatus: verificationStatusSchema.nullable(),
    consumptionEventIds: z.array(z.string().min(1))
  })
  .superRefine((day, ctx) => {
    for (const key of nutrientKeySchema.options) {
      if (day.totals[key] === null && !day.incompleteNutrients.includes(key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['incompleteNutrients'],
          message: `${key} has no total, so it must be listed as incomplete.`
        });
      }
    }
  });

export type Nutrients = z.infer<typeof nutrientsSchema>;
export type NutrientKey = z.infer<typeof nutrientKeySchema>;
export type NutritionBasis = z.infer<typeof nutritionBasisSchema>;
export type NutritionFacts = z.infer<typeof nutritionFactsSchema>;
export type NutritionSnapshot = z.infer<typeof nutritionSnapshotSchema>;
export type DailyNutrition = z.infer<typeof dailyNutritionSchema>;
