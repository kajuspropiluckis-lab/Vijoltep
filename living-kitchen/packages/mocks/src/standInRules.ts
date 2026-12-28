/**
 * MOCK ONLY. Rough stand-ins that keep the mocks consistent while CORE is being built.
 * The numbers here are not product decisions. CORE must not copy them, and nothing outside this package may import them.
 */
import {
  nutrientKeySchema,
  type ConsumptionEvent,
  type DailyNutrition,
  type ExpiryAssessment,
  type Nutrients,
  type NutritionSnapshot,
  type PantryItem,
  type ProductCatalogEntry,
  type Quantity,
  type VerificationStatus
} from '@living-kitchen/contracts';

const DAY_MS = 86_400_000;
const EXPIRING_SOON_DAYS = 3;
const OPENED_SHELF_LIFE_DAYS: Record<string, number> = { 'product-milk': 3 };

const roundToTenth = (value: number) => Math.round(value * 10) / 10;

export function standInExpiry(item: PantryItem, today: string): ExpiryAssessment {
  const shelfLifeDays = OPENED_SHELF_LIFE_DAYS[item.productId];
  const openedLimit =
    item.openedAt && shelfLifeDays !== undefined
      ? new Date(Date.parse(item.openedAt.slice(0, 10)) + shelfLifeDays * DAY_MS).toISOString().slice(0, 10)
      : null;
  const isOpenedLimitFirst = openedLimit !== null && openedLimit < item.expiryDate;
  const effectiveDate = isOpenedLimitFirst ? openedLimit : item.expiryDate;
  const daysRemaining = Math.round((Date.parse(effectiveDate) - Date.parse(today)) / DAY_MS);

  let status: ExpiryAssessment['status'];
  if (daysRemaining > EXPIRING_SOON_DAYS) status = 'fresh';
  else if (daysRemaining > 0) status = 'expiringSoon';
  else if (daysRemaining === 0) status = 'expiresToday';
  else if (isOpenedLimitFirst) status = 'pastOpenedShelfLife';
  else status = item.expiryType === 'useBy' ? 'pastUseBy' : 'pastBestBefore';

  return {
    pantryItemId: item.id,
    expiryDate: item.expiryDate,
    expiryType: item.expiryType,
    openedAt: item.openedAt,
    storageState: item.storageState,
    limitedBy: isOpenedLimitFirst ? 'openedShelfLife' : 'printedDate',
    effectiveDate,
    status,
    daysRemaining,
    assessedOn: today,
    provenance: isOpenedLimitFirst
      ? { source: 'estimate', confidence: 0.6, verificationStatus: 'estimated' }
      : item.expiryProvenance
  };
}

export function standInNutrition(product: ProductCatalogEntry, quantity: Quantity): NutritionSnapshot | null {
  if (!product.nutrition) return null;
  const { basis, nutrients, provenance } = product.nutrition;
  const [unit, basisAmount] = { per100g: ['g', 100], per100ml: ['ml', 100], perPiece: ['pcs', 1] }[basis] as [
    Quantity['unit'],
    number
  ];
  if (unit !== quantity.unit) return null;

  const scaled = {} as Nutrients;
  for (const key of nutrientKeySchema.options) {
    const value = nutrients[key];
    scaled[key] = value === null ? null : roundToTenth((value * quantity.amount) / basisAmount);
  }
  return { nutrients: scaled, provenance };
}

const WEAKEST_FIRST: VerificationStatus[] = ['estimated', 'unverified', 'userConfirmed', 'verified'];

export function standInDailyNutrition(date: string, events: ConsumptionEvent[]): DailyNutrition {
  const totals = {} as Nutrients;
  const incompleteNutrients: DailyNutrition['incompleteNutrients'] = [];

  for (const key of nutrientKeySchema.options) {
    const values = events.map((event) => event.nutrition?.nutrients[key] ?? null);
    const known = values.filter((value) => value !== null);
    if (known.length < values.length) incompleteNutrients.push(key);
    // A day with no events is a true zero. A day whose events all lack the value is unknown.
    totals[key] = values.length > 0 && known.length === 0 ? null : roundToTenth(known.reduce((a, b) => a + b, 0));
  }

  const statuses = events.flatMap((event) => event.nutrition?.provenance.verificationStatus ?? []);
  return {
    date,
    totals,
    incompleteNutrients,
    verificationStatus: WEAKEST_FIRST.find((status) => statuses.includes(status)) ?? null,
    consumptionEventIds: events.map((event) => event.id)
  };
}
