import { describe, expect, test } from 'bun:test';
import { pantryItemSchema } from '../src';
import { issuePaths, verified } from './helpers';

const unopened = {
  id: 'item-1',
  ownerId: 'user-1',
  productId: 'product-1',
  originalQuantity: { amount: 1000, unit: 'ml' },
  remainingQuantity: { amount: 1000, unit: 'ml' },
  expiryDate: '2027-01-12',
  expiryType: 'useBy',
  expiryProvenance: verified,
  openingStatus: 'unopened',
  storageState: 'refrigerated',
  createdAt: '2026-12-20T12:00:00.000Z',
  updatedAt: '2026-12-20T12:00:00.000Z'
};
const first = '2026-12-24T18:00:00.000Z';
const second = '2026-12-26T08:15:00.000Z';
const opened = { ...unopened, openingStatus: 'opened', openedAt: first };
const reopened = { ...opened, openingHistory: [{ openedAt: first }, { openedAt: second }] };

const paths = (input: unknown) => issuePaths(pantryItemSchema, input);

test.each([
  ['unopened', unopened],
  ['opened', opened],
  ['opened, date unknown', { ...opened, openedAt: undefined }],
  ['reopened', reopened],
  ['used up', { ...opened, remainingQuantity: { amount: 0, unit: 'ml' } }],
  ['empty history', { ...unopened, openingHistory: [] }]
])('accepts an item that is %s', (_name, item) => {
  expect(paths(item)).toEqual([]);
});

test('drops catalog fields', () => {
  const parsed = pantryItemSchema.parse({ ...unopened, name: 'Milk', barcode: '2000000000015' });
  expect(Object.keys(parsed).sort()).toEqual(Object.keys(unopened).sort());
});

test.each(Object.keys(unopened))('%s is required', (field) => {
  expect(paths({ ...unopened, [field]: undefined })).toEqual([field]);
});

describe('quantities', () => {
  test.each([-1, Number.NaN, Number.POSITIVE_INFINITY, '5'])('rejects amount %p', (amount) => {
    expect(paths({ ...unopened, remainingQuantity: { amount, unit: 'ml' } })).toEqual(['remainingQuantity.amount']);
  });

  test('rejects an unknown unit', () => {
    expect(paths({ ...unopened, remainingQuantity: { amount: 1, unit: 'cup' } })).toEqual(['remainingQuantity.unit']);
  });

  test('rejects grams left in a package measured in millilitres', () => {
    expect(paths({ ...unopened, remainingQuantity: { amount: 1, unit: 'g' } })).toEqual(['remainingQuantity.unit']);
  });

  test('rejects more left than the package held', () => {
    expect(paths({ ...unopened, remainingQuantity: { amount: 1001, unit: 'ml' } })).toEqual(['remainingQuantity.amount']);
  });
});

describe('opening', () => {
  test.each([
    ['unopened with openedAt', { ...unopened, openedAt: first }, 'openedAt'],
    ['unopened with events', { ...unopened, openingHistory: [{ openedAt: first }] }, 'openingHistory'],
    ['history without openedAt', { ...reopened, openedAt: undefined }, 'openedAt'],
    ['openedAt that is the latest opening', { ...reopened, openedAt: second }, 'openedAt'],
    [
      'history out of order',
      { ...reopened, openedAt: second, openingHistory: [{ openedAt: second }, { openedAt: first }] },
      'openingHistory.1.openedAt'
    ]
  ])('rejects %s', (_name, item, path) => {
    expect(paths(item)).toEqual([path]);
  });

  test('compares openedAt as a moment, not as text', () => {
    expect(paths({ ...reopened, openedAt: '2026-12-24T18:00:00Z' })).toEqual([]);
  });
});

test('rejects updatedAt before createdAt', () => {
  expect(paths({ ...unopened, updatedAt: '2026-12-19T12:00:00.000Z' })).toEqual(['updatedAt']);
});
