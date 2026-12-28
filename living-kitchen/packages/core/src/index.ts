import type { Services } from '@living-kitchen/contracts';

/**
 * What CORE has to deliver: one function that builds the real services.
 * Nothing is implemented yet. Until it is, the app runs on @living-kitchen/mocks.
 */
export type CreateCoreServices = () => Services;
