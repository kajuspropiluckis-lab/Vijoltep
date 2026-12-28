// Keeps the documentation and the code in step: a field or method missing from either side fails here.
import { expect, test } from 'bun:test';
import * as contracts from '@living-kitchen/contracts';
import { createMockServices } from '@living-kitchen/mocks';
import { join } from 'node:path';

const readDoc = (name: string) => Bun.file(join(import.meta.dir, '../docs', name)).text();

/** Names in the first column of the table under "### <heading>". */
function documentedNames(doc: string, heading: string): string[] {
  const section = doc.split(/^#{2,3} /m).find((part) => part.split(/\r?\n/, 1)[0] === heading) ?? '';
  return [...section.matchAll(/^\| `(\w+)(?:\(\))?`/gm)].map((match) => match[1] ?? '').sort();
}

const entities = {
  Provenance: contracts.provenanceSchema,
  ProductCatalogEntry: contracts.productCatalogEntrySchema,
  PantryItem: contracts.pantryItemSchema,
  Nutrients: contracts.nutrientsSchema,
  NutritionFacts: contracts.nutritionFactsSchema,
  DailyNutrition: contracts.dailyNutritionSchema,
  ScanSession: contracts.scanSessionSchema,
  OcrExtraction: contracts.ocrExtractionSchema,
  ExpiryDateCandidate: contracts.expiryDateCandidateSchema,
  ExpiryAssessment: contracts.expiryAssessmentSchema,
  ConsumptionEvent: contracts.consumptionEventSchema,
  Recipe: contracts.recipeSchema,
  RecipeRecommendation: contracts.recipeRecommendationSchema,
  Notification: contracts.notificationSchema,
  NotificationPreferences: contracts.notificationPreferencesSchema
};

test.each(Object.entries(entities))('SHARED_CONTRACT.md lists exactly the fields of %s', async (name, schema) => {
  expect(documentedNames(await readDoc('SHARED_CONTRACT.md'), name)).toEqual(Object.keys(schema.shape).sort());
});

test.each(Object.entries(createMockServices()))('API_CONTRACT.md lists exactly the methods of services.%s', async (name, service) => {
  expect(documentedNames(await readDoc('API_CONTRACT.md'), `services.${name}`)).toEqual(Object.keys(service).sort());
});

test('API_CONTRACT.md lists every error code', async () => {
  const codes = contracts.appErrorSchema.options.map((option) => option.shape.code.value).sort();
  expect(documentedNames(await readDoc('API_CONTRACT.md'), 'Errors')).toEqual(codes);
});
