import { z } from 'zod';
import {
  calendarDateSchema,
  idSchema,
  positiveQuantitySchema,
  provenanceSchema,
  quantitySchema,
  timestampSchema
} from './common';

export const expiryTypeSchema = z.enum(['useBy', 'bestBefore']);

export const openingStatusSchema = z.enum(['unopened', 'opened']);

export const openingEventSchema = z.object({
  openedAt: timestampSchema
});

export const storageStateSchema = z.enum(['ambient', 'refrigerated', 'frozen']);

/**
 * One physical food package owned by a user and stored in their pantry.
 * Product facts (name, brand, barcode...) live in ProductCatalog, never here.
 */
export const pantryItemSchema = z
  .object({
    id: idSchema,
    ownerId: idSchema,
    productId: idSchema,
    originalQuantity: positiveQuantitySchema,
    remainingQuantity: quantitySchema,
    expiryDate: calendarDateSchema,
    expiryType: expiryTypeSchema,
    expiryProvenance: provenanceSchema,
    openingStatus: openingStatusSchema,
    /** The first opening. Absent on an opened item when the date is unknown. */
    openedAt: timestampSchema.optional(),
    openingHistory: z.array(openingEventSchema).optional(),
    storageState: storageStateSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema
  })
  .superRefine((item, ctx) => {
    const addIssue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });

    if (item.remainingQuantity.unit !== item.originalQuantity.unit) {
      addIssue(['remainingQuantity', 'unit'], 'remainingQuantity must use the unit of originalQuantity.');
    } else if (item.remainingQuantity.amount > item.originalQuantity.amount) {
      addIssue(['remainingQuantity', 'amount'], 'remainingQuantity cannot exceed originalQuantity.');
    }

    if (Date.parse(item.updatedAt) < Date.parse(item.createdAt)) {
      addIssue(['updatedAt'], 'updatedAt cannot be earlier than createdAt.');
    }

    const history = item.openingHistory ?? [];

    if (item.openingStatus === 'unopened') {
      if (item.openedAt !== undefined) {
        addIssue(['openedAt'], 'An unopened item cannot have openedAt.');
      }
      if (history.length > 0) {
        addIssue(['openingHistory'], 'An unopened item cannot have opening events.');
      }
      return;
    }

    const [firstEvent] = history;
    if (!firstEvent) return;

    // Compared as instants: "10:00:00Z" and "10:00:00.000Z" are the same moment.
    if (item.openedAt === undefined || Date.parse(item.openedAt) !== Date.parse(firstEvent.openedAt)) {
      addIssue(['openedAt'], 'openedAt must match the first event in openingHistory.');
    }

    history.forEach((event, index) => {
      const previous = history[index - 1];
      if (previous && Date.parse(event.openedAt) < Date.parse(previous.openedAt)) {
        addIssue(['openingHistory', index, 'openedAt'], 'openingHistory must be ordered from oldest to newest.');
      }
    });
  });

export type ExpiryType = z.infer<typeof expiryTypeSchema>;
export type OpeningStatus = z.infer<typeof openingStatusSchema>;
export type OpeningEvent = z.infer<typeof openingEventSchema>;
export type StorageState = z.infer<typeof storageStateSchema>;
export type PantryItem = z.infer<typeof pantryItemSchema>;
