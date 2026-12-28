# Shared contract

The data that CORE and UI exchange. The source is `packages/contracts/src`. `tests/docs.test.ts` fails when a table here and its schema list different fields.

Import everything from one place:

```ts
import { pantryItemSchema, type PantryItem } from '@living-kitchen/contracts';
```

## Data rules

1. **Calendar dates** are `YYYY-MM-DD` strings. Never pass one through `new Date()` to display it: the day can shift with the time zone.
2. **Timestamps** are ISO 8601 in UTC, ending in `Z`.
3. **Units** are `g`, `ml` and `pcs`. They are never converted into each other.
4. **Unknown is `null`**, and the key is still required. An optional key means "does not apply", except `openedAt`, described under PantryItem.
5. **Nutrition always carries its provenance.**
6. **An estimate can never be `verified`.** The schema rejects it.
7. **`useBy` and `bestBefore` are different types** and lead to different statuses.
8. **UI never calculates** nutrition, expiry, or recipe ranking. CORE does.
9. **UI gets validated results** through the service interfaces.
10. **Every inventory change names one `pantryItemId`**, never a product.
11. **A scan changes nothing until confirmed**, and one scan session yields at most one package.

### Quantity

`{ amount, unit }`. `amount` is 0 or more. Original, consumed and recipe amounts must be above 0.

### Provenance

| Field | Type | Meaning |
| --- | --- | --- |
| `source` | `manufacturer`, `openDatabase`, `ocr`, `user`, `estimate` | Where the value came from. |
| `confidence` | 0 to 1 | How sure the source is. |
| `verificationStatus` | `verified`, `userConfirmed`, `unverified`, `estimated` | How to present it. |

| Source | Allowed statuses |
| --- | --- |
| manufacturer, openDatabase | verified, userConfirmed, unverified |
| ocr | userConfirmed, unverified |
| user | userConfirmed |
| estimate | estimated |

## Product catalog

### ProductCatalogEntry

What a product is. It says nothing about the packages someone owns.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | |
| `barcode` | string or null | EAN-8, UPC-A, EAN-13 or GTIN-14 with a valid check digit. UPC-A is stored as EAN-13, with a leading 0. No two entries share a barcode. |
| `name` | string | |
| `brand` | string or null | |
| `packageSize` | Quantity or null | |
| `ingredients` | string[] or null | |
| `allergens` | `{ allergen, presence }[]` or null | `null` = unknown. `[]` = the label declares none. Never show `null` as allergen free. |
| `nutrition` | NutritionFacts or null | |
| `provenance` | Provenance | Applies to everything except `nutrition`, which has its own. |
| `createdAt` | timestamp | |
| `updatedAt` | timestamp | |

## Pantry

### PantryItem

One physical package. Two cartons of the same milk are two PantryItems with one `productId`.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | Identifies this package. |
| `ownerId` | string | The user who owns it. |
| `productId` | string | Its ProductCatalogEntry. Many packages can share it. |
| `originalQuantity` | Quantity | What a full package held. |
| `remainingQuantity` | Quantity | Same unit as `originalQuantity`, and never more. 0 = used up. |
| `expiryDate` | calendar date | Printed on this package. |
| `expiryType` | `useBy`, `bestBefore` | |
| `expiryProvenance` | Provenance | How the date was obtained. |
| `openingStatus` | `unopened`, `opened` | |
| `openedAt` | timestamp, optional | The **first** opening. Absent when unopened, or when opened on an unknown date. |
| `openingHistory` | `{ openedAt }[]`, optional | Oldest first. If it has events, the first equals `openedAt`. |
| `storageState` | `ambient`, `refrigerated`, `frozen` | |
| `createdAt` | timestamp | |
| `updatedAt` | timestamp | Send it back as `expectedUpdatedAt` when changing the quantity. |

## Nutrition

### Nutrients

Each is a number of 0 or more, or `null` when unknown.

| Field | Unit |
| --- | --- |
| `caloriesKcal` | kcal |
| `proteinG` | g |
| `carbohydratesG` | g |
| `fatG` | g |
| `saturatedFatG` | g |
| `sugarsG` | g |
| `fibreG` | g |
| `saltG` | g |

### NutritionFacts

| Field | Type | Meaning |
| --- | --- | --- |
| `basis` | `per100g`, `per100ml`, `perPiece` | What the numbers refer to. |
| `nutrients` | Nutrients | |
| `provenance` | Provenance | |

`NutritionSnapshot` has the same `nutrients` and `provenance` for one concrete amount, so it has no `basis`.

### DailyNutrition

| Field | Type | Meaning |
| --- | --- | --- |
| `date` | calendar date | The user's local day. |
| `totals` | Nutrients | Sum of known values. `null` when nothing is known. 0 on a day with no food logged. |
| `incompleteNutrients` | nutrient names | At least one event had no value, so the total is too low. Show that. |
| `verificationStatus` | status or null | The weakest among the day's events. |
| `consumptionEventIds` | string[] | |

## Scanning

### ScanSession

One attempt to identify one package.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | |
| `ownerId` | string | |
| `status` | `processing`, `awaitingConfirmation`, `confirmed`, `cancelled`, `failed` | |
| `barcode` | `{ barcode, confidence }` or null | |
| `ocr` | OcrExtraction or null | |
| `match` | `matched`, `ambiguous` or `notFound` | `matched` has a `product`; `ambiguous` has `candidates`. |
| `expiryDateCandidates` | ExpiryDateCandidate[] | |
| `requiredConfirmations` | field names | What the user still has to check. |
| `existingPantryItemIds` | string[] | Packages of this product already at home. Ask whether this is one of them. |
| `pantryItemId` | string or null | Set exactly when `confirmed`. |
| `errors` | `{ code, message }[]` | Not empty when `failed`. |
| `createdAt` | timestamp | |
| `updatedAt` | timestamp | |

### OcrExtraction

Every field is `{ value, rawText, confidence }`. `value` is `null` when it could not be read.

| Field | Value |
| --- | --- |
| `productName` | string |
| `brand` | string |
| `packageSize` | Quantity |
| `ingredients` | string[] |
| `nutritionBasis` | nutrition basis |
| `nutrients` | One such field for each nutrient |

### ExpiryDateCandidate

| Field | Type | Meaning |
| --- | --- | --- |
| `date` | calendar date | |
| `type` | expiry type or null | `null` = the label does not say. Ask; never guess. |
| `rawText` | string | As printed. |
| `confidence` | 0 to 1 | |

## Expiry

### ExpiryAssessment

CORE's verdict on one package.

| Field | Type | Meaning |
| --- | --- | --- |
| `pantryItemId` | string | |
| `expiryDate` | calendar date | As printed. |
| `expiryType` | expiry type | |
| `openedAt` | timestamp, optional | |
| `storageState` | storage state | |
| `limitedBy` | `printedDate`, `openedShelfLife` | Which limit comes first. |
| `effectiveDate` | calendar date | The last good day. Never later than `expiryDate`. |
| `status` | see below | |
| `daysRemaining` | integer | Days until `effectiveDate`. Negative once passed. |
| `assessedOn` | calendar date | The day this was worked out for. |
| `provenance` | Provenance | |

| Status | When |
| --- | --- |
| fresh, expiringSoon | `daysRemaining` above 0. CORE sets the threshold. |
| expiresToday | `daysRemaining` is 0. |
| pastUseBy | Past a printed use-by date. A safety warning. |
| pastBestBefore | Past a printed best-before date. A quality note. |
| pastOpenedShelfLife | Open for too long. |

## Consumption

### ConsumptionEvent

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | |
| `requestId` | string | Chosen by the caller. Repeating it does not consume twice. |
| `ownerId` | string | |
| `pantryItemId` | string | The package it came from. |
| `productId` | string | |
| `quantity` | Quantity | |
| `nutrition` | NutritionSnapshot or null | Fixed at that moment. Later catalog edits do not change it. |
| `meal` | `{ type, recipeId }` or null | `type` is `breakfast`, `lunch`, `dinner` or `snack`. |
| `consumedAt` | timestamp | |
| `consumedOn` | calendar date | The user's local day. Daily nutrition uses this. |
| `createdAt` | timestamp | |

## Recipes

### Recipe

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | |
| `title` | string | |
| `imageUrl` | URL or null | |
| `servings` | integer | |
| `preparationMinutes` | integer | |
| `ingredients` | `{ id, name, quantity, isOptional }[]` | `quantity` is `null` for "to taste". |
| `steps` | string[] | |
| `nutritionPerServing` | NutritionSnapshot or null | |

### RecipeRecommendation

| Field | Type | Meaning |
| --- | --- | --- |
| `recipe` | Recipe | |
| `availableIngredients` | `{ ingredientId, pantryItemIds }[]` | |
| `missingIngredients` | `{ ingredientId, missingQuantity }[]` | An ingredient partly in stock is in both lists. |
| `expiringIngredients` | `{ pantryItemId, effectiveDate, daysRemaining }[]` | Soonest first. Never food past its date. |
| `reasons` | `usesExpiringItems`, `allIngredientsAvailable`, `fewIngredientsMissing` | Why it is recommended. |

## Notifications

### Notification

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | |
| `ownerId` | string | |
| `type` | `useByApproaching`, `bestBeforeApproaching`, `openedShelfLifeEnding`, `recipeSuggestion` | |
| `productId` | string or null | Required for expiry types. |
| `pantryItemId` | string or null | Required for expiry types. |
| `triggerDate` | calendar date | The day it is about to be sent. |
| `scheduledFor` | timestamp or null | Exact time, after quiet hours are applied. |
| `schedulingState` | `pending`, `scheduled`, `cancelled` | |
| `deliveryState` | `notSent`, `delivered`, `failed` | |
| `createdAt` | timestamp | |

### NotificationPreferences

| Field | Type | Meaning |
| --- | --- | --- |
| `isEnabled` | boolean | |
| `enabledTypes` | notification types | |
| `useByLeadDays` | 0 to 30 | Days of warning. |
| `bestBeforeLeadDays` | 0 to 30 | |
| `deliveryTime` | `HH:MM` | Local time. |
| `quietHours` | `{ start, end }` or null | May run past midnight. |
| `timeZone` | string | IANA name, such as `Europe/Vilnius`. |
