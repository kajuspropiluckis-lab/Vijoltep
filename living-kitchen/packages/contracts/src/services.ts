import { z } from 'zod';
import {
  calendarDateSchema,
  idSchema,
  positiveQuantitySchema,
  quantitySchema,
  timestampSchema,
  type Quantity
} from './common';
import { mealSchema, type ConsumptionEvent } from './consumption';
import type { ExpiryAssessment } from './expiry';
import type { Notification, NotificationPreferences } from './notifications';
import { nutrientsSchema, nutritionBasisSchema, type DailyNutrition, type NutritionSnapshot } from './nutrition';
import { expiryTypeSchema, storageStateSchema, type PantryItem } from './pantryItem';
import { allergenDeclarationSchema, barcodeSchema, type ProductCatalogEntry } from './productCatalog';
import type { RecipeRecommendation } from './recipes';
import type { ServiceResult } from './result';
import type { ScanSession } from './scanning';

// Every service acts for the signed-in user, so no input carries an ownerId.

export const scanProductInputSchema = z
  .object({
    /** Continue a session, for example to add a photo of the expiry date. Omit to start a new one. */
    scanSessionId: idSchema.optional(),
    /** As read by the camera. CORE validates it. */
    barcode: z.string().min(1).optional(),
    images: z.array(z.object({ uri: z.string().min(1), shows: z.enum(['front', 'ingredients', 'nutrition', 'expiry']) }))
  })
  .refine((input) => input.barcode !== undefined || input.images.length > 0, {
    path: ['images'],
    message: 'Provide a barcode or at least one image.'
  });

/** CORE sets the provenance: UI cannot declare its own data verified. */
export const newProductInputSchema = z.object({
  barcode: barcodeSchema.nullable(),
  name: z.string().min(1),
  brand: z.string().min(1).nullable(),
  packageSize: positiveQuantitySchema.nullable(),
  ingredients: z.array(z.string().min(1)).nullable(),
  allergens: z.array(allergenDeclarationSchema).nullable(),
  nutrition: z.object({ basis: nutritionBasisSchema, nutrients: nutrientsSchema }).nullable()
});

export const confirmProductInputSchema = z.object({
  scanSessionId: idSchema,
  decision: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('addPackage'),
      product: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('existing'), productId: idSchema }),
        z.object({ kind: z.literal('new'), product: newProductInputSchema })
      ]),
      originalQuantity: positiveQuantitySchema,
      expiryDate: calendarDateSchema,
      expiryType: expiryTypeSchema,
      storageState: storageStateSchema
    }),
    /** The scanned package is already in the pantry: link it and add nothing. */
    z.object({ kind: z.literal('useExistingPackage'), pantryItemId: idSchema })
  ])
});

export const pantryFilterSchema = z.object({
  productId: idSchema.optional(),
  storageState: storageStateSchema.optional(),
  /** Used-up packages are left out unless this is true. */
  includeUsedUp: z.boolean().optional()
});

export const updatePantryQuantityInputSchema = z.object({
  pantryItemId: idSchema,
  remainingQuantity: quantitySchema,
  /** `updatedAt` of the item the user was looking at. A newer one gives a "staleData" conflict. */
  expectedUpdatedAt: timestampSchema
});

export const openPantryItemInputSchema = z.object({
  pantryItemId: idSchema,
  openedAt: timestampSchema
});

export const consumePantryItemInputSchema = z.object({
  /** One new id per user action. Reuse it when retrying. */
  requestId: idSchema,
  pantryItemId: idSchema,
  quantity: positiveQuantitySchema,
  meal: mealSchema.nullable(),
  consumedAt: timestampSchema,
  consumedOn: calendarDateSchema
});

export const consumptionRangeSchema = z
  .object({ from: calendarDateSchema, to: calendarDateSchema })
  .refine((range) => range.from <= range.to, { path: ['to'], message: '"to" cannot be before "from".' });

export const recipeRecommendationQuerySchema = z.object({
  limit: z.int().positive().optional(),
  maxPreparationMinutes: z.int().positive().optional()
});

export type ScanProductInput = z.infer<typeof scanProductInputSchema>;
export type NewProductInput = z.infer<typeof newProductInputSchema>;
export type ConfirmProductInput = z.infer<typeof confirmProductInputSchema>;
export type PantryFilter = z.infer<typeof pantryFilterSchema>;
export type UpdatePantryQuantityInput = z.infer<typeof updatePantryQuantityInputSchema>;
export type OpenPantryItemInput = z.infer<typeof openPantryItemInputSchema>;
export type ConsumePantryItemInput = z.infer<typeof consumePantryItemInputSchema>;
export type ConsumptionRange = z.infer<typeof consumptionRangeSchema>;
export type RecipeRecommendationQuery = z.infer<typeof recipeRecommendationQuerySchema>;

export interface ProductScanningService {
  /** Starts or continues a scan session. Never changes the pantry. */
  scanProduct(input: ScanProductInput): ServiceResult<ScanSession, 'validation' | 'notFound' | 'conflict'>;
  getScanSession(scanSessionId: string): ServiceResult<ScanSession, 'notFound'>;
  /** The only way a scan reaches the pantry. Repeating it for one session returns the same package. */
  confirmProduct(
    input: ConfirmProductInput
  ): ServiceResult<{ session: ScanSession; pantryItem: PantryItem }, 'validation' | 'notFound' | 'conflict'>;
  cancelScan(scanSessionId: string): ServiceResult<ScanSession, 'notFound' | 'conflict'>;
}

export interface ProductCatalogRepository {
  getProduct(productId: string): ServiceResult<ProductCatalogEntry, 'notFound'>;
  /** For lists. Unknown ids are left out of the answer. */
  getProducts(productIds: string[]): ServiceResult<ProductCatalogEntry[]>;
  searchProducts(text: string): ServiceResult<ProductCatalogEntry[]>;
}

export interface PantryRepository {
  getPantryItems(filter?: PantryFilter): ServiceResult<PantryItem[], 'validation'>;
  getPantryItem(pantryItemId: string): ServiceResult<PantryItem, 'notFound'>;
  /** Corrects the remaining amount. For eating, use ConsumptionService, which also records nutrition. */
  updatePantryQuantity(
    input: UpdatePantryQuantityInput
  ): ServiceResult<PantryItem, 'validation' | 'notFound' | 'conflict'>;
  /** Adds an opening. `openedAt` keeps the first one; if that date is unknown, the item is returned unchanged. */
  openPantryItem(input: OpenPantryItemInput): ServiceResult<PantryItem, 'validation' | 'notFound'>;
}

export interface NutritionService {
  getDailyNutrition(date: string): ServiceResult<DailyNutrition, 'validation'>;
  /** Nutrition of an amount before it is eaten. null when unknown. Saves nothing. */
  previewNutrition(
    pantryItemId: string,
    quantity: Quantity
  ): ServiceResult<NutritionSnapshot | null, 'validation' | 'notFound'>;
}

export interface ConsumptionService {
  /** Lowers the package's remaining quantity and records the event together. Opens an unopened package. */
  consumePantryItem(
    input: ConsumePantryItemInput
  ): ServiceResult<{ event: ConsumptionEvent; pantryItem: PantryItem }, 'validation' | 'notFound' | 'conflict'>;
  /** Both days included. Oldest first. */
  getConsumptionEvents(range: ConsumptionRange): ServiceResult<ConsumptionEvent[], 'validation'>;
}

export interface ExpiryService {
  getExpiryStatus(pantryItemId: string): ServiceResult<ExpiryAssessment, 'notFound'>;
  /** For lists. Unknown ids are left out of the answer. */
  getExpiryStatuses(pantryItemIds: string[]): ServiceResult<ExpiryAssessment[]>;
}

export interface RecipeRecommendationService {
  /** Best first. */
  getRecipeRecommendations(query?: RecipeRecommendationQuery): ServiceResult<RecipeRecommendation[], 'validation'>;
}

export interface NotificationService {
  getNotifications(): ServiceResult<Notification[]>;
  getNotificationPreferences(): ServiceResult<NotificationPreferences>;
  updateNotificationPreferences(
    preferences: NotificationPreferences
  ): ServiceResult<NotificationPreferences, 'validation'>;
}

/** Everything UI gets from CORE. Mock and production implementations both provide exactly this. */
export interface Services {
  scanning: ProductScanningService;
  catalog: ProductCatalogRepository;
  pantry: PantryRepository;
  nutrition: NutritionService;
  consumption: ConsumptionService;
  expiry: ExpiryService;
  recipes: RecipeRecommendationService;
  notifications: NotificationService;
}
