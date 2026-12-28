import type { CalendarDate, Services } from '@living-kitchen/contracts';
import { createMockServices, mockToday } from '@living-kitchen/mocks';

// The only file that knows whether the app runs on mocks or on CORE. Owned by CORE.
// Screens import `services` and `getToday` from here, so switching to CORE changes no screen.

export const services: Services = createMockServices();

/** The user's current calendar day. The mock world stands still at `mockToday`. */
export const getToday = (): CalendarDate => mockToday;
