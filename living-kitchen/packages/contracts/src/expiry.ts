import { z } from 'zod';
import { calendarDateSchema, idSchema, provenanceSchema, timestampSchema } from './common';
import { expiryTypeSchema, storageStateSchema } from './pantryItem';

export const expiryStatusSchema = z.enum([
  'fresh',
  'expiringSoon',
  'expiresToday',
  'pastUseBy',
  'pastBestBefore',
  'pastOpenedShelfLife'
]);

/** Both arguments are calendar dates, which Date.parse reads as UTC midnight, so no time zone is involved. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** CORE's verdict on one package. UI shows it and never works it out itself. */
export const expiryAssessmentSchema = z
  .object({
    pantryItemId: idSchema,
    expiryDate: calendarDateSchema,
    expiryType: expiryTypeSchema,
    openedAt: timestampSchema.optional(),
    storageState: storageStateSchema,
    /** Which limit comes first: the printed date, or how long the product keeps once opened. */
    limitedBy: z.enum(['printedDate', 'openedShelfLife']),
    /** The last good day after applying `limitedBy`. */
    effectiveDate: calendarDateSchema,
    status: expiryStatusSchema,
    /** Days from assessedOn to effectiveDate. Negative once it has passed. */
    daysRemaining: z.int(),
    assessedOn: calendarDateSchema,
    provenance: provenanceSchema
  })
  .superRefine((assessment, ctx) => {
    const { daysRemaining, effectiveDate, expiryDate, limitedBy } = assessment;
    const addIssue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });

    if (limitedBy === 'printedDate' ? effectiveDate !== expiryDate : effectiveDate > expiryDate) {
      addIssue('effectiveDate', 'effectiveDate must equal the printed date, or be no later when opening limits it.');
    }
    if (daysRemaining !== daysBetween(assessment.assessedOn, effectiveDate)) {
      addIssue('daysRemaining', 'daysRemaining must be the days from assessedOn to effectiveDate.');
    }

    const printedPastStatus = assessment.expiryType === 'useBy' ? 'pastUseBy' : 'pastBestBefore';
    const pastStatus = limitedBy === 'printedDate' ? printedPastStatus : 'pastOpenedShelfLife';
    const allowed: ExpiryStatus[] =
      daysRemaining < 0 ? [pastStatus] : daysRemaining === 0 ? ['expiresToday'] : ['fresh', 'expiringSoon'];
    if (!allowed.includes(assessment.status)) {
      addIssue('status', `status must be ${allowed.join(' or ')}.`);
    }
  });

export type ExpiryStatus = z.infer<typeof expiryStatusSchema>;
export type ExpiryAssessment = z.infer<typeof expiryAssessmentSchema>;
