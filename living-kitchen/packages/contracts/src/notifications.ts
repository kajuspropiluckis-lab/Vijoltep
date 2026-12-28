import { z } from 'zod';
import { calendarDateSchema, idSchema, timestampSchema } from './common';

export const notificationTypeSchema = z.enum([
  'useByApproaching',
  'bestBeforeApproaching',
  'openedShelfLifeEnding',
  'recipeSuggestion'
]);

export const schedulingStateSchema = z.enum(['pending', 'scheduled', 'cancelled']);

export const deliveryStateSchema = z.enum(['notSent', 'delivered', 'failed']);

export const notificationSchema = z
  .object({
    id: idSchema,
    ownerId: idSchema,
    type: notificationTypeSchema,
    productId: idSchema.nullable(),
    pantryItemId: idSchema.nullable(),
    triggerDate: calendarDateSchema,
    /** The exact send time after applying delivery time and quiet hours. null until scheduled. */
    scheduledFor: timestampSchema.nullable(),
    schedulingState: schedulingStateSchema,
    deliveryState: deliveryStateSchema,
    createdAt: timestampSchema
  })
  .superRefine((notification, ctx) => {
    const addIssue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });

    if (notification.type !== 'recipeSuggestion') {
      if (notification.pantryItemId === null) addIssue('pantryItemId', 'An expiry notification must name its package.');
      if (notification.productId === null) addIssue('productId', 'An expiry notification must name its product.');
    }
    if (notification.schedulingState === 'scheduled' && notification.scheduledFor === null) {
      addIssue('scheduledFor', 'A scheduled notification needs a time.');
    }
    if (notification.deliveryState !== 'notSent' && notification.schedulingState !== 'scheduled') {
      addIssue('deliveryState', 'Only a scheduled notification can be delivered or fail.');
    }
  });

/** Local wall-clock time, HH:MM, 24-hour. */
export const localTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM, 24-hour.');

/** May run past midnight, such as 22:00 to 07:00. */
export const quietHoursSchema = z
  .object({ start: localTimeSchema, end: localTimeSchema })
  .refine((hours) => hours.start !== hours.end, { path: ['end'], message: 'Quiet hours cannot start and end together.' });

const leadDaysSchema = z.int().min(0).max(30);

export const notificationPreferencesSchema = z.object({
  isEnabled: z.boolean(),
  enabledTypes: z.array(notificationTypeSchema),
  useByLeadDays: leadDaysSchema,
  bestBeforeLeadDays: leadDaysSchema,
  deliveryTime: localTimeSchema,
  quietHours: quietHoursSchema.nullable(),
  /** IANA name, such as "Europe/Vilnius". */
  timeZone: z.string().min(1)
});

export type NotificationType = z.infer<typeof notificationTypeSchema>;
export type Notification = z.infer<typeof notificationSchema>;
export type QuietHours = z.infer<typeof quietHoursSchema>;
export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;
