import type { z } from 'zod';

/** Paths of the validation issues, such as ['remainingQuantity.amount']. Empty when valid. */
export function issuePaths(schema: z.ZodType, input: unknown): string[] {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

export const verified = { source: 'manufacturer', confidence: 1, verificationStatus: 'verified' };
export const estimated = { source: 'estimate', confidence: 0.5, verificationStatus: 'estimated' };

export const nutrients = {
  caloriesKcal: 52,
  proteinG: 3.3,
  carbohydratesG: 4.7,
  fatG: 2.5,
  saturatedFatG: 1.6,
  sugarsG: 4.7,
  fibreG: 0,
  saltG: 0.1
};
