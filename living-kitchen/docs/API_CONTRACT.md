# API contract

The services UI calls. The source is `packages/contracts/src/services.ts`; exact input and return types are there. `tests/docs.test.ts` fails when a table here and the code list different methods.

```ts
import { services } from './src/services'; // in apps/mobile

const result = await services.pantry.getPantryItem(id);
if (result.ok) show(result.data);
else showError(result.error.code);
```

## Rules for every method

- It resolves to `{ ok: true, data }` or `{ ok: false, error }`. It never rejects.
- It acts for the signed-in user, so no input has an `ownerId`.
- Besides the errors listed below, any method can return `network`, `offline`, `permission` or `unexpected`.
- After a change, fetch again whatever the screen shows. Nothing is pushed.

## Services

### services.scanning

`ProductScanningService`. UI shows the camera and passes on what it captured. CORE does the recognition.

| Method | Returns | Errors |
| --- | --- | --- |
| `scanProduct()` | ScanSession | validation, notFound, conflict |
| `getScanSession()` | ScanSession | notFound |
| `confirmProduct()` | `{ session, pantryItem }` | validation, notFound, conflict |
| `cancelScan()` | ScanSession | notFound, conflict |

- `scanProduct` never changes the pantry. Pass `scanSessionId` to add a photo to a scan.
- `confirmProduct` takes a decision: `addPackage` creates one package; `useExistingPackage` links one already at home. Repeating it for one session returns the same package.
- A new product with a barcode that is already in the catalog gives a `validation` error. Use the existing product.
- UI sends no provenance. CORE decides it.

### services.catalog

`ProductCatalogRepository`

| Method | Returns | Errors |
| --- | --- | --- |
| `getProduct()` | ProductCatalogEntry | notFound |
| `getProducts()` | ProductCatalogEntry[] | |
| `searchProducts()` | ProductCatalogEntry[] | |

### services.pantry

`PantryRepository`

| Method | Returns | Errors |
| --- | --- | --- |
| `getPantryItems()` | PantryItem[] | validation |
| `getPantryItem()` | PantryItem | notFound |
| `updatePantryQuantity()` | PantryItem | validation, notFound, conflict |
| `openPantryItem()` | PantryItem | validation, notFound |

- `getPantryItems` leaves out used-up packages unless `includeUsedUp` is true.
- `updatePantryQuantity` corrects the amount left. For eating, use `consumePantryItem`.
- A `staleData` conflict means the package changed since the screen loaded it. Load it again and ask the user.

### services.nutrition

`NutritionService`

| Method | Returns | Errors |
| --- | --- | --- |
| `getDailyNutrition()` | DailyNutrition | validation |
| `previewNutrition()` | NutritionSnapshot or null | validation, notFound |

Use `previewNutrition` to show the nutrition of an amount before it is eaten. Do not calculate it on the screen.

### services.consumption

`ConsumptionService`

| Method | Returns | Errors |
| --- | --- | --- |
| `consumePantryItem()` | `{ event, pantryItem }` | validation, notFound, conflict |
| `getConsumptionEvents()` | ConsumptionEvent[] | validation |

- Create one `requestId` per user action and reuse it when retrying. A repeated id returns the first event and its package, whatever else the input says.
- Consuming from an unopened package opens it.

### services.expiry

`ExpiryService`

| Method | Returns | Errors |
| --- | --- | --- |
| `getExpiryStatus()` | ExpiryAssessment | notFound |
| `getExpiryStatuses()` | ExpiryAssessment[] | |

Use `getExpiryStatuses` and `getProducts` for lists. Both leave out unknown ids, so match results by id, not by position.

### services.recipes

`RecipeRecommendationService`

| Method | Returns | Errors |
| --- | --- | --- |
| `getRecipeRecommendations()` | RecipeRecommendation[] | validation |

Best first. Keep the order.

### services.notifications

`NotificationService`

| Method | Returns | Errors |
| --- | --- | --- |
| `getNotifications()` | Notification[] | |
| `getNotificationPreferences()` | NotificationPreferences | |
| `updateNotificationPreferences()` | NotificationPreferences | validation |

## Errors

`error.message` is for logs. Write the user's text from `error.code`.

| Code | Extra fields | Meaning |
| --- | --- | --- |
| `validation` | `issues: { path, message }[]` | The input was wrong. `path` names the field. |
| `network` | | The request failed. Offer a retry. |
| `offline` | | No connection. |
| `permission` | `permission` | `camera`, `photos`, `notifications` or `account` access is missing. |
| `notFound` | `entity`, `id` | It does not exist or is not this user's. |
| `conflict` | `reason` | `staleData`, `insufficientQuantity` or `scanSessionClosed`. |
| `unexpected` | | A bug or an unknown failure. |

## Screen states

`toLoadState(result)` turns a result into `success`, `empty` or `error`. Start with `{ status: 'loading' }`.

```ts
const [pantry, setPantry] = useState<LoadState<PantryItem[]>>({ status: 'loading' });
services.pantry.getPantryItems().then((result) => setPantry(toLoadState(result)));
```
