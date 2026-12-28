import { z } from 'zod';

export const idSchema = z.string().min(1);

/** A moment in time: ISO 8601 in UTC, ending in "Z". */
export const timestampSchema = z.iso.datetime();

/** A calendar day, YYYY-MM-DD. Keep it a string: `new Date()` would shift it between time zones. */
export const calendarDateSchema = z.iso.date();

/** 0 = no confidence, 1 = certain. */
export const confidenceSchema = z.number().min(0).max(1);

/** Grams and millilitres are never converted into each other. */
export const quantityUnitSchema = z.enum(['g', 'ml', 'pcs']);

export const quantitySchema = z.object({
  amount: z.number().nonnegative(),
  unit: quantityUnitSchema
});

export const positiveQuantitySchema = z.object({
  amount: z.number().positive(),
  unit: quantityUnitSchema
});

export const dataSourceSchema = z.enum(['manufacturer', 'openDatabase', 'ocr', 'user', 'estimate']);

export const verificationStatusSchema = z.enum(['verified', 'userConfirmed', 'unverified', 'estimated']);

const allowedStatuses: Record<DataSource, readonly VerificationStatus[]> = {
  manufacturer: ['verified', 'userConfirmed', 'unverified'],
  openDatabase: ['verified', 'userConfirmed', 'unverified'],
  ocr: ['userConfirmed', 'unverified'],
  user: ['userConfirmed'],
  estimate: ['estimated']
};

/** Where a value came from and how far to trust it. An estimate can never be marked verified. */
export const provenanceSchema = z
  .object({
    source: dataSourceSchema,
    confidence: confidenceSchema,
    verificationStatus: verificationStatusSchema
  })
  .superRefine((provenance, ctx) => {
    if (!allowedStatuses[provenance.source].includes(provenance.verificationStatus)) {
      ctx.addIssue({
        code: 'custom',
        path: ['verificationStatus'],
        message: `Data from "${provenance.source}" cannot be "${provenance.verificationStatus}".`
      });
    }
  });

export type CalendarDate = z.infer<typeof calendarDateSchema>;
export type Timestamp = z.infer<typeof timestampSchema>;
export type QuantityUnit = z.infer<typeof quantityUnitSchema>;
export type Quantity = z.infer<typeof quantitySchema>;
export type DataSource = z.infer<typeof dataSourceSchema>;
export type VerificationStatus = z.infer<typeof verificationStatusSchema>;
export type Provenance = z.infer<typeof provenanceSchema>;
