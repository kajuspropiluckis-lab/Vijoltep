import { z } from 'zod';
import { idSchema, positiveQuantitySchema, provenanceSchema, timestampSchema } from './common';
import { nutritionFactsSchema } from './nutrition';

function hasValidCheckDigit(barcode: string): boolean {
  const digits = [...barcode].map(Number);
  const checkDigit = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === checkDigit;
}

/**
 * EAN-8, UPC-A, EAN-13 or GTIN-14, including the check digit.
 * UPC-A becomes EAN-13: phones report the same code either way, and it must match one product.
 */
export const barcodeSchema = z
  .string()
  .regex(/^(\d{8}|\d{12,14})$/, 'A barcode has 8, 12, 13 or 14 digits.')
  .refine(hasValidCheckDigit, 'The barcode check digit is wrong.')
  .overwrite((barcode) => (barcode.length === 12 ? `0${barcode}` : barcode));

/** The 14 allergens that EU law requires on labels. */
export const allergenSchema = z.enum([
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soybeans',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs'
]);

export const allergenDeclarationSchema = z.object({
  allergen: allergenSchema,
  presence: z.enum(['contains', 'mayContain'])
});

/** What a product is. Physical packages of it are PantryItems. null = unknown. */
export const productCatalogEntrySchema = z.object({
  id: idSchema,
  barcode: barcodeSchema.nullable(),
  name: z.string().min(1),
  brand: z.string().min(1).nullable(),
  packageSize: positiveQuantitySchema.nullable(),
  ingredients: z.array(z.string().min(1)).nullable(),
  /** null = unknown, [] = the label declares none. Never show null as "allergen free". */
  allergens: z.array(allergenDeclarationSchema).nullable(),
  nutrition: nutritionFactsSchema.nullable(),
  provenance: provenanceSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema
});

export type Allergen = z.infer<typeof allergenSchema>;
export type AllergenDeclaration = z.infer<typeof allergenDeclarationSchema>;
export type ProductCatalogEntry = z.infer<typeof productCatalogEntrySchema>;
