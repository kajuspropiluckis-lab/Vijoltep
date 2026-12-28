import type { AppError, Result } from '@living-kitchen/contracts';

/** The data of a successful result. Fails the test on an error. */
export function dataOf<T>(result: Result<T, AppError>): T {
  if (!result.ok) throw new Error(`Expected data, got ${JSON.stringify(result.error)}`);
  return result.data;
}

/** The error of a failed result. Fails the test on success. */
export function errorOf(result: Result<unknown, AppError>): AppError {
  if (result.ok) throw new Error(`Expected an error, got ${JSON.stringify(result.data)}`);
  return result.error;
}
