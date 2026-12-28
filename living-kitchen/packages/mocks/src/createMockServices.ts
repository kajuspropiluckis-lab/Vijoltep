import {
  barcodeSchema,
  calendarDateSchema,
  confirmProductInputSchema,
  consumePantryItemInputSchema,
  consumptionRangeSchema,
  err,
  notificationPreferencesSchema,
  ok,
  openPantryItemInputSchema,
  pantryFilterSchema,
  positiveQuantitySchema,
  recipeRecommendationQuerySchema,
  scanProductInputSchema,
  updatePantryQuantityInputSchema,
  type AppErrorOf,
  type ConsumptionEvent,
  type PantryItem,
  type ProductCatalogEntry,
  type Provenance,
  type ScanSession,
  type Services
} from '@living-kitchen/contracts';
import {
  consumptionFixtures,
  mockNow,
  mockToday,
  mockUserId,
  notificationFixtures,
  notificationPreferencesFixture,
  pantryItemFixtures,
  productFixtures,
  recipeRecommendationFixtures,
  scanFixtures,
  unknownYogurtBarcode
} from './fixtures';
import { standInDailyNutrition, standInExpiry, standInNutrition } from './standInRules';

type ErrorOfMethod<M> = M extends (...args: never[]) => Promise<infer R>
  ? Extract<R, { ok: false }> extends { error: infer E }
    ? E
    : never
  : never;

/** Errors to return, by service and method. Only errors that the method can really give are accepted. */
export type MockFailures = {
  [S in keyof Services]?: { [M in keyof Services[S]]?: ErrorOfMethod<Services[S][M]> };
};

export interface MockOptions {
  /** Start with an empty pantry, history, recipes and notifications, to build empty states. */
  isEmpty?: boolean;
  /** Wait before every answer, to build loading states. */
  delayMs?: number;
  failures?: MockFailures;
}

interface Schema<T> {
  safeParse(input: unknown):
    | { success: true; data: T }
    | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
}

function invalid(path: string, message: string) {
  return err<AppErrorOf<'validation'>>({ code: 'validation', message, issues: [{ path, message }] });
}

function parseInput<T>(schema: Schema<T>, input: unknown) {
  const parsed = schema.safeParse(input);
  if (parsed.success) return ok(parsed.data);
  const issues = parsed.error.issues.map(({ path, message }) => ({ path: path.join('.'), message }));
  return err<AppErrorOf<'validation'>>({ code: 'validation', message: 'Invalid input.', issues });
}

function notFound(entity: AppErrorOf<'notFound'>['entity'], id: string) {
  return err<AppErrorOf<'notFound'>>({ code: 'notFound', message: `No ${entity} with id "${id}".`, entity, id });
}

function conflict(reason: AppErrorOf<'conflict'>['reason'], message: string) {
  return err<AppErrorOf<'conflict'>>({ code: 'conflict', message, reason });
}

/** Avoids results such as 640.1999999999999 after subtracting decimals. */
const subtract = (a: number, b: number) => Math.round((a - b) * 1000) / 1000;

const byId = <T extends { id: string }>(records: T[]) => new Map(records.map((record) => [record.id, record]));

const userConfirmed: Provenance = { source: 'user', confidence: 1, verificationStatus: 'userConfirmed' };

/** In-memory implementation of every shared service. Each call to this function starts a fresh world. */
export function createMockServices({ isEmpty = false, delayMs = 0, failures = {} }: MockOptions = {}): Services {
  const products = byId<ProductCatalogEntry>(Object.values(productFixtures));
  const items = byId<PantryItem>(isEmpty ? [] : Object.values(pantryItemFixtures));
  const sessions = new Map<string, ScanSession>();
  const events: ConsumptionEvent[] = isEmpty ? [] : Object.values(consumptionFixtures);
  let preferences = notificationPreferencesFixture;

  let lastId = 0;
  const nextId = (prefix: string) => `${prefix}-mock-${++lastId}`;

  // Each write is one second later than the last, so updatedAt always changes.
  let clock = Date.parse(mockNow);
  const now = () => new Date((clock += 1000)).toISOString();

  function save<T extends { id: string }>(store: Map<string, T>, record: T): T {
    store.set(record.id, record);
    return record;
  }

  function withOpening(item: PantryItem, openedAt: string): PantryItem {
    if (item.openingStatus === 'unopened') {
      return { ...item, openingStatus: 'opened', openedAt, openingHistory: [{ openedAt }] };
    }
    if (item.openedAt === undefined) return item;
    const history = item.openingHistory?.length ? item.openingHistory : [{ openedAt: item.openedAt }];
    return { ...item, openingHistory: [...history, { openedAt }] };
  }

  const services: Services = {
    scanning: {
      async scanProduct(input) {
        const parsed = parseInput(scanProductInputSchema, input);
        if (!parsed.ok) return parsed;
        const { images, scanSessionId } = parsed.data;
        const parsedBarcode = barcodeSchema.optional().safeParse(parsed.data.barcode);
        if (!parsedBarcode.success) return invalid('barcode', 'Not a valid barcode.');
        const barcode = parsedBarcode.data;

        const expiryDateCandidates: ScanSession['expiryDateCandidates'] = images.some((image) => image.shows === 'expiry')
          ? [{ date: '2027-01-15', type: 'useBy', rawText: 'USE BY 15.01.2027', confidence: 0.93 }]
          : [];

        if (scanSessionId !== undefined) {
          const session = sessions.get(scanSessionId);
          if (!session) return notFound('scanSession', scanSessionId);
          if (session.status !== 'awaitingConfirmation') return conflict('scanSessionClosed', 'This scan is finished.');
          return ok(
            save(sessions, {
              ...session,
              expiryDateCandidates: [...session.expiryDateCandidates, ...expiryDateCandidates],
              updatedAt: now()
            })
          );
        }

        const timestamp = now();
        const common = { id: nextId('scan'), createdAt: timestamp, updatedAt: timestamp };
        if (barcode === undefined || barcode === unknownYogurtBarcode) {
          return ok(
            save(sessions, {
              ...scanFixtures.incompleteOcrScan,
              ...common,
              barcode: barcode === undefined ? null : scanFixtures.incompleteOcrScan.barcode
            })
          );
        }

        const product = [...products.values()].find((candidate) => candidate.barcode === barcode);
        return ok(
          save<ScanSession>(sessions, {
            ...common,
            ownerId: mockUserId,
            status: 'awaitingConfirmation',
            barcode: { barcode, confidence: 0.99 },
            ocr: null,
            match: product ? { status: 'matched', product, confidence: 0.99 } : { status: 'notFound' },
            expiryDateCandidates,
            requiredConfirmations: product
              ? ['expiryDate', 'expiryType']
              : ['product', 'packageSize', 'nutrition', 'expiryDate', 'expiryType'],
            existingPantryItemIds: [...items.values()]
              .filter((item) => item.productId === product?.id && item.remainingQuantity.amount > 0)
              .map((item) => item.id),
            pantryItemId: null,
            errors: []
          })
        );
      },

      async getScanSession(scanSessionId) {
        const session = sessions.get(scanSessionId);
        return session ? ok(session) : notFound('scanSession', scanSessionId);
      },

      async confirmProduct(input) {
        const parsed = parseInput(confirmProductInputSchema, input);
        if (!parsed.ok) return parsed;
        const { decision, scanSessionId } = parsed.data;
        const session = sessions.get(scanSessionId);
        if (!session) return notFound('scanSession', scanSessionId);

        if (session.pantryItemId !== null) {
          const existing = items.get(session.pantryItemId);
          return existing ? ok({ session, pantryItem: existing }) : notFound('pantryItem', session.pantryItemId);
        }
        if (session.status !== 'awaitingConfirmation') return conflict('scanSessionClosed', 'This scan was cancelled.');

        let pantryItem: PantryItem;
        const timestamp = now();
        if (decision.kind === 'useExistingPackage') {
          const existing = items.get(decision.pantryItemId);
          if (!existing) return notFound('pantryItem', decision.pantryItemId);
          if (session.match.status === 'matched' && session.match.product.id !== existing.productId) {
            return invalid('decision.pantryItemId', 'That package is a different product.');
          }
          pantryItem = existing;
        } else {
          let productId: string;
          if (decision.product.kind === 'existing') {
            productId = decision.product.productId;
            if (!products.has(productId)) return notFound('product', productId);
          } else {
            const { nutrition, ...details } = decision.product.product;
            if (details.barcode !== null && [...products.values()].some(({ barcode }) => barcode === details.barcode)) {
              return invalid('decision.product.product.barcode', 'The catalog already has this barcode.');
            }
            productId = save<ProductCatalogEntry>(products, {
              ...details,
              id: nextId('product'),
              nutrition: nutrition && { ...nutrition, provenance: userConfirmed },
              provenance: userConfirmed,
              createdAt: timestamp,
              updatedAt: timestamp
            }).id;
          }
          pantryItem = save<PantryItem>(items, {
            id: nextId('item'),
            ownerId: mockUserId,
            productId,
            originalQuantity: decision.originalQuantity,
            remainingQuantity: decision.originalQuantity,
            expiryDate: decision.expiryDate,
            expiryType: decision.expiryType,
            expiryProvenance: userConfirmed,
            openingStatus: 'unopened',
            storageState: decision.storageState,
            createdAt: timestamp,
            updatedAt: timestamp
          });
        }

        const confirmed = save<ScanSession>(sessions, {
          ...session,
          status: 'confirmed',
          requiredConfirmations: [],
          pantryItemId: pantryItem.id,
          updatedAt: timestamp
        });
        return ok({ session: confirmed, pantryItem });
      },

      async cancelScan(scanSessionId) {
        const session = sessions.get(scanSessionId);
        if (!session) return notFound('scanSession', scanSessionId);
        if (session.status === 'confirmed') return conflict('scanSessionClosed', 'This scan was already confirmed.');
        return ok(save<ScanSession>(sessions, { ...session, status: 'cancelled', updatedAt: now() }));
      }
    },

    catalog: {
      async getProduct(productId) {
        const product = products.get(productId);
        return product ? ok(product) : notFound('product', productId);
      },
      async getProducts(productIds) {
        return ok(productIds.flatMap((id) => products.get(id) ?? []));
      },
      async searchProducts(text) {
        const wanted = text.trim().toLowerCase();
        return ok(
          [...products.values()].filter((product) => `${product.name} ${product.brand ?? ''}`.toLowerCase().includes(wanted))
        );
      }
    },

    pantry: {
      async getPantryItems(filter = {}) {
        const parsed = parseInput(pantryFilterSchema, filter);
        if (!parsed.ok) return parsed;
        const { includeUsedUp = false, productId, storageState } = parsed.data;
        return ok(
          [...items.values()].filter(
            (item) =>
              (includeUsedUp || item.remainingQuantity.amount > 0) &&
              (productId === undefined || item.productId === productId) &&
              (storageState === undefined || item.storageState === storageState)
          )
        );
      },
      async getPantryItem(pantryItemId) {
        const item = items.get(pantryItemId);
        return item ? ok(item) : notFound('pantryItem', pantryItemId);
      },
      async updatePantryQuantity(input) {
        const parsed = parseInput(updatePantryQuantityInputSchema, input);
        if (!parsed.ok) return parsed;
        const { expectedUpdatedAt, pantryItemId, remainingQuantity } = parsed.data;
        const item = items.get(pantryItemId);
        if (!item) return notFound('pantryItem', pantryItemId);
        if (remainingQuantity.unit !== item.originalQuantity.unit) {
          return invalid('remainingQuantity.unit', `This package is measured in ${item.originalQuantity.unit}.`);
        }
        if (remainingQuantity.amount > item.originalQuantity.amount) {
          return invalid('remainingQuantity.amount', 'More than the package held.');
        }
        if (Date.parse(expectedUpdatedAt) !== Date.parse(item.updatedAt)) {
          return conflict('staleData', 'The package changed in the meantime.');
        }
        return ok(save(items, { ...item, remainingQuantity, updatedAt: now() }));
      },
      async openPantryItem(input) {
        const parsed = parseInput(openPantryItemInputSchema, input);
        if (!parsed.ok) return parsed;
        const { openedAt, pantryItemId } = parsed.data;
        const item = items.get(pantryItemId);
        if (!item) return notFound('pantryItem', pantryItemId);
        const latest = item.openingHistory?.at(-1)?.openedAt ?? item.openedAt;
        if (latest !== undefined && Date.parse(openedAt) < Date.parse(latest)) {
          return invalid('openedAt', 'Earlier than the last recorded opening.');
        }
        const opened = withOpening(item, openedAt);
        return ok(opened === item ? item : save(items, { ...opened, updatedAt: now() }));
      }
    },

    nutrition: {
      async getDailyNutrition(date) {
        const parsed = parseInput(calendarDateSchema, date);
        if (!parsed.ok) return parsed;
        return ok(standInDailyNutrition(date, events.filter((event) => event.consumedOn === date)));
      },
      async previewNutrition(pantryItemId, quantity) {
        const parsed = parseInput(positiveQuantitySchema, quantity);
        if (!parsed.ok) return parsed;
        const item = items.get(pantryItemId);
        if (!item) return notFound('pantryItem', pantryItemId);
        if (parsed.data.unit !== item.originalQuantity.unit) {
          return invalid('unit', `This package is measured in ${item.originalQuantity.unit}.`);
        }
        const product = products.get(item.productId);
        return ok(product ? standInNutrition(product, parsed.data) : null);
      }
    },

    consumption: {
      async consumePantryItem(input) {
        const parsed = parseInput(consumePantryItemInputSchema, input);
        if (!parsed.ok) return parsed;
        const { pantryItemId, quantity, requestId } = parsed.data;
        const repeated = events.find((event) => event.requestId === requestId);
        const item = items.get(repeated?.pantryItemId ?? pantryItemId);
        if (!item) return notFound('pantryItem', pantryItemId);
        if (repeated) return ok({ event: repeated, pantryItem: item });

        if (quantity.unit !== item.remainingQuantity.unit) {
          return invalid('quantity.unit', `This package is measured in ${item.remainingQuantity.unit}.`);
        }
        if (quantity.amount > item.remainingQuantity.amount) {
          return conflict('insufficientQuantity', 'The package holds less than that.');
        }

        const timestamp = now();
        const product = products.get(item.productId);
        const event: ConsumptionEvent = {
          ...parsed.data,
          id: nextId('event'),
          ownerId: mockUserId,
          productId: item.productId,
          nutrition: product ? standInNutrition(product, quantity) : null,
          createdAt: timestamp
        };
        events.push(event);
        const opened = item.openingStatus === 'unopened' ? withOpening(item, event.consumedAt) : item;
        const pantryItem = save(items, {
          ...opened,
          remainingQuantity: { ...quantity, amount: subtract(item.remainingQuantity.amount, quantity.amount) },
          updatedAt: timestamp
        });
        return ok({ event, pantryItem });
      },
      async getConsumptionEvents(range) {
        const parsed = parseInput(consumptionRangeSchema, range);
        if (!parsed.ok) return parsed;
        const { from, to } = parsed.data;
        return ok(
          events
            .filter((event) => event.consumedOn >= from && event.consumedOn <= to)
            .sort((a, b) => Date.parse(a.consumedAt) - Date.parse(b.consumedAt))
        );
      }
    },

    expiry: {
      async getExpiryStatus(pantryItemId) {
        const item = items.get(pantryItemId);
        return item ? ok(standInExpiry(item, mockToday)) : notFound('pantryItem', pantryItemId);
      },
      async getExpiryStatuses(pantryItemIds) {
        return ok(
          pantryItemIds.flatMap((id) => {
            const item = items.get(id);
            return item ? standInExpiry(item, mockToday) : [];
          })
        );
      }
    },

    recipes: {
      async getRecipeRecommendations(query = {}) {
        const parsed = parseInput(recipeRecommendationQuerySchema, query);
        if (!parsed.ok) return parsed;
        const { limit, maxPreparationMinutes = Infinity } = parsed.data;
        const recommendations = isEmpty ? [] : recipeRecommendationFixtures;
        return ok(
          recommendations.filter(({ recipe }) => recipe.preparationMinutes <= maxPreparationMinutes).slice(0, limit)
        );
      }
    },

    notifications: {
      async getNotifications() {
        return ok(isEmpty ? [] : notificationFixtures);
      },
      async getNotificationPreferences() {
        return ok(preferences);
      },
      async updateNotificationPreferences(input) {
        const parsed = parseInput(notificationPreferencesSchema, input);
        if (parsed.ok) preferences = parsed.data;
        return parsed;
      }
    }
  };

  return withMockBehaviour(services, delayMs, failures);
}

/** Adds the delay and forced failures, and copies answers so that callers cannot change the mock's data. */
function withMockBehaviour(services: Services, delayMs: number, failures: MockFailures): Services {
  type Methods = Record<string, (...args: unknown[]) => Promise<unknown>>;
  const wrapped: Record<string, Methods> = {};

  for (const [serviceName, methods] of Object.entries(services) as [string, Methods][]) {
    const serviceFailures = (failures as Record<string, Record<string, unknown> | undefined>)[serviceName];
    const wrappedMethods: Methods = {};
    for (const [methodName, method] of Object.entries(methods)) {
      wrappedMethods[methodName] = async (...args) => {
        if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
        const error = serviceFailures?.[methodName];
        const result = error ? { ok: false, error } : await method(...args);
        return JSON.parse(JSON.stringify(result));
      };
    }
    wrapped[serviceName] = wrappedMethods;
  }
  return wrapped as unknown as Services;
}
