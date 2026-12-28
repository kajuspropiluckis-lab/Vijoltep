# Product spec

Living Kitchen is a mobile app (iOS and Android) that tracks the food someone has at home. It helps them use food before it expires, see what they eat, and decide what to cook.

## What a user can do

| Area | The user can |
| --- | --- |
| Scan | Scan a barcode and photograph the label, correct what was read, and add the package to the pantry. |
| Pantry | See each package with what is left, its date and whether it is open. |
| Expiry | See what to use first, and get a reminder in time. |
| Consumption | Record what they ate from a package, and as part of which meal. |
| Nutrition | See the day's nutrition, including how complete and reliable it is. |
| Recipes | Get recipes that use what they have, starting with what expires first. |

## Promises to the user

- **Nothing is added without confirmation.** A scan only proposes.
- **Unknown is shown as unknown**, never as zero or "none". This matters most for allergens and nutrition.
- **Estimates look like estimates.**
- **Use-by is about safety; best-before is about quality.** The app words them differently.

## Not decided yet

These need an owner's decision before CORE builds them. The mocks use placeholder values.

- How many days before a date counts as "expiring soon".
- How long each kind of product keeps once opened.
- Freezing. The contract treats frozen food like any other, so it counts as past its date once the printed date passes. Allowing longer needs a contract change.
- Removing a package that was added by mistake or thrown away, and moving one to the freezer. No service method does either yet.
- Packages with no printed date. `expiryDate` is currently required.
- Several people sharing one pantry. Each package currently has one owner.
- Backend, database, sign-in, OCR provider and product data source.
