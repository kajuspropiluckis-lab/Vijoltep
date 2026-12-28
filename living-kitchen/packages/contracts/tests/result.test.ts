import { expect, test } from 'bun:test';
import { appErrorSchema, err, ok, quantitySchema, resultSchema, toLoadState } from '../src';
import { issuePaths } from './helpers';

const schema = resultSchema(quantitySchema);

test('a result is either data or an error', () => {
  expect(issuePaths(schema, ok({ amount: 1, unit: 'g' }))).toEqual([]);
  expect(issuePaths(schema, err({ code: 'offline', message: '' }))).toEqual([]);
  expect(issuePaths(schema, { ok: true })).toEqual(['data']);
  expect(issuePaths(schema, { ok: false })).toEqual(['error']);
  expect(issuePaths(schema, ok({ amount: 1, unit: 'cup' }))).toEqual(['data.unit']);
});

test.each([
  { code: 'validation', message: '', issues: [{ path: 'name', message: 'Required' }] },
  { code: 'network', message: '' },
  { code: 'offline', message: '' },
  { code: 'permission', message: '', permission: 'camera' },
  { code: 'notFound', message: '', entity: 'pantryItem', id: 'item-1' },
  { code: 'conflict', message: '', reason: 'staleData' },
  { code: 'unexpected', message: '' }
])('accepts the error $code', (error) => {
  expect(issuePaths(appErrorSchema, error)).toEqual([]);
});

test('an unknown error code is rejected', () => {
  expect(issuePaths(appErrorSchema, { code: 'boom', message: '' })).toEqual(['code']);
});

test('toLoadState covers success, empty and error', () => {
  const error = { code: 'network', message: '' } as const;
  expect(toLoadState(ok([1]))).toEqual({ status: 'success', data: [1] });
  expect(toLoadState(ok([]))).toEqual({ status: 'empty' });
  expect(toLoadState(ok(null), (data) => data === null)).toEqual({ status: 'empty' });
  expect(toLoadState(err(error))).toEqual({ status: 'error', error });
});
