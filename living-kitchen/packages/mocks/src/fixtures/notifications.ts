import type { Notification, NotificationPreferences } from '@living-kitchen/contracts';
import { mockUserId } from './clock';

export const notificationFixtures: Notification[] = [
  {
    id: 'notification-1',
    ownerId: mockUserId,
    type: 'useByApproaching',
    productId: 'product-chicken',
    pantryItemId: 'item-chicken-1',
    triggerDate: '2026-12-28',
    scheduledFor: '2026-12-28T07:00:00.000Z',
    schedulingState: 'scheduled',
    deliveryState: 'delivered',
    createdAt: '2026-12-27T16:05:00.000Z'
  },
  {
    id: 'notification-2',
    ownerId: mockUserId,
    type: 'useByApproaching',
    productId: 'product-milk',
    pantryItemId: 'item-milk-1',
    triggerDate: '2027-01-11',
    scheduledFor: '2027-01-11T07:00:00.000Z',
    schedulingState: 'scheduled',
    deliveryState: 'notSent',
    createdAt: '2026-12-27T16:00:00.000Z'
  }
];

export const notificationPreferencesFixture: NotificationPreferences = {
  isEnabled: true,
  enabledTypes: ['useByApproaching', 'bestBeforeApproaching', 'openedShelfLifeEnding'],
  useByLeadDays: 1,
  bestBeforeLeadDays: 3,
  deliveryTime: '09:00',
  quietHours: { start: '22:00', end: '07:00' },
  timeZone: 'Europe/Vilnius'
};
