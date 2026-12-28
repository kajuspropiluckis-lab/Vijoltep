import { z } from 'zod';
import {
  calendarDateSchema,
  confidenceSchema,
  idSchema,
  positiveQuantitySchema,
  timestampSchema
} from './common';
import { nutritionBasisSchema } from './nutrition';
import { expiryTypeSchema } from './pantryItem';
import { barcodeSchema, productCatalogEntrySchema } from './productCatalog';

export const barcodeResultSchema = z.object({
  barcode: barcodeSchema,
  confidence: confidenceSchema
});

/** One value read from a label. value = null means it was not found or not readable. */
function extractedFieldSchema<T extends z.ZodType>(value: T) {
  return z.object({
    value: value.nullable(),
    rawText: z.string().nullable(),
    confidence: confidenceSchema
  });
}

const extractedTextSchema = extractedFieldSchema(z.string().min(1));
const extractedNutrientSchema = extractedFieldSchema(z.number().nonnegative());

export const ocrExtractionSchema = z.object({
  productName: extractedTextSchema,
  brand: extractedTextSchema,
  packageSize: extractedFieldSchema(positiveQuantitySchema),
  ingredients: extractedFieldSchema(z.array(z.string().min(1))),
  nutritionBasis: extractedFieldSchema(nutritionBasisSchema),
  nutrients: z.object({
    caloriesKcal: extractedNutrientSchema,
    proteinG: extractedNutrientSchema,
    carbohydratesG: extractedNutrientSchema,
    fatG: extractedNutrientSchema,
    saturatedFatG: extractedNutrientSchema,
    sugarsG: extractedNutrientSchema,
    fibreG: extractedNutrientSchema,
    saltG: extractedNutrientSchema
  })
});

export const expiryDateCandidateSchema = z.object({
  date: calendarDateSchema,
  /** null when the label does not make clear which kind of date it is. Ask the user; never guess. */
  type: expiryTypeSchema.nullable(),
  rawText: z.string(),
  confidence: confidenceSchema
});

export const productMatchSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('matched'),
    product: productCatalogEntrySchema,
    confidence: confidenceSchema
  }),
  z.object({
    status: z.literal('ambiguous'),
    candidates: z.array(z.object({ product: productCatalogEntrySchema, confidence: confidenceSchema })).min(2)
  }),
  z.object({ status: z.literal('notFound') })
]);

export const scanErrorSchema = z.object({
  code: z.enum(['barcodeUnreadable', 'labelUnreadable', 'imageUnavailable', 'lookupFailed']),
  /** For logs. UI writes its own text from `code`. */
  message: z.string()
});

export const confirmationFieldSchema = z.enum([
  'product',
  'packageSize',
  'nutrition',
  'expiryDate',
  'expiryType'
]);

export const scanStatusSchema = z.enum(['processing', 'awaitingConfirmation', 'confirmed', 'cancelled', 'failed']);

/** One attempt to identify one physical package. It adds nothing to the pantry until the user confirms. */
export const scanSessionSchema = z
  .object({
    id: idSchema,
    ownerId: idSchema,
    status: scanStatusSchema,
    barcode: barcodeResultSchema.nullable(),
    ocr: ocrExtractionSchema.nullable(),
    match: productMatchSchema,
    expiryDateCandidates: z.array(expiryDateCandidateSchema),
    /** What the user still has to check or fill in. */
    requiredConfirmations: z.array(confirmationFieldSchema),
    /** Packages of the matched product already in the pantry. Ask whether this is one of them. */
    existingPantryItemIds: z.array(idSchema),
    /** The package this session created or was linked to. Set only once confirmed. */
    pantryItemId: idSchema.nullable(),
    errors: z.array(scanErrorSchema),
    createdAt: timestampSchema,
    updatedAt: timestampSchema
  })
  .superRefine((session, ctx) => {
    if ((session.status === 'confirmed') !== (session.pantryItemId !== null)) {
      ctx.addIssue({
        code: 'custom',
        path: ['pantryItemId'],
        message: 'pantryItemId is set exactly when the session is confirmed.'
      });
    }
    if (session.status === 'failed' && session.errors.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['errors'], message: 'A failed session must say why.' });
    }
  });

export type BarcodeResult = z.infer<typeof barcodeResultSchema>;
export type OcrExtraction = z.infer<typeof ocrExtractionSchema>;
export type ExpiryDateCandidate = z.infer<typeof expiryDateCandidateSchema>;
export type ProductMatch = z.infer<typeof productMatchSchema>;
export type ScanError = z.infer<typeof scanErrorSchema>;
export type ConfirmationField = z.infer<typeof confirmationFieldSchema>;
export type ScanStatus = z.infer<typeof scanStatusSchema>;
export type ScanSession = z.infer<typeof scanSessionSchema>;
