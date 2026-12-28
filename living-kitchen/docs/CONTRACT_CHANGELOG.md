# Contract changelog

Newest first. The version is the one in `packages/contracts/package.json`. Raise the second number for a breaking change and the third for any other.

## 0.1.1 (2026-12-28)

- A UPC-A barcode is now stored as EAN-13. Some phones report the same code with 12 digits and others with 13, which would have made two products of one.
- Written down: no two catalog entries share a barcode, and a repeated `requestId` returns the first event with its own package.

## 0.1.0 (2026-12-28)

First version: product catalog, pantry, nutrition, scanning, expiry, consumption, recipes, notifications, results and errors, and eight service interfaces.

Includes the request to show when a package was opened: `PantryItem.openedAt` and `PantryItem.openingHistory`, both optional.
