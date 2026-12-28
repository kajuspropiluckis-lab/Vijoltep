import { z } from 'zod';

/** `message` is for logs. UI writes its own text from `code`. */
export const appErrorSchema = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('validation'),
    message: z.string(),
    issues: z.array(z.object({ path: z.string(), message: z.string() })).min(1)
  }),
  z.object({ code: z.literal('network'), message: z.string() }),
  z.object({ code: z.literal('offline'), message: z.string() }),
  z.object({
    code: z.literal('permission'),
    message: z.string(),
    permission: z.enum(['camera', 'photos', 'notifications', 'account'])
  }),
  z.object({
    code: z.literal('notFound'),
    message: z.string(),
    entity: z.enum(['product', 'pantryItem', 'scanSession']),
    id: z.string()
  }),
  z.object({
    code: z.literal('conflict'),
    message: z.string(),
    reason: z.enum(['staleData', 'insufficientQuantity', 'scanSessionClosed'])
  }),
  z.object({ code: z.literal('unexpected'), message: z.string() })
]);

export type AppError = z.infer<typeof appErrorSchema>;
export type AppErrorCode = AppError['code'];
export type AppErrorOf<C extends AppErrorCode> = Extract<AppError, { code: C }>;

export type Result<T, E extends AppError = AppError> = { ok: true; data: T } | { ok: false; error: E };

/** Any service call can fail in these ways. */
export type CommonErrorCode = 'network' | 'offline' | 'permission' | 'unexpected';

/** What every service method returns. It resolves with an error; it never rejects. */
export type ServiceResult<T, C extends AppErrorCode = never> = Promise<Result<T, AppErrorOf<C | CommonErrorCode>>>;

export function resultSchema<T extends z.ZodType>(data: T) {
  return z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), data }),
    z.object({ ok: z.literal(false), error: appErrorSchema })
  ]);
}

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}

export function err<E extends AppError>(error: E): { ok: false; error: E } {
  return { ok: false, error };
}

/** What a screen can be showing. Offline, permission, conflict and the rest are in `error.code`. */
export type LoadState<T, E extends AppError = AppError> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'empty' }
  | { status: 'error'; error: E };

/** An empty array becomes "empty". Pass `isEmpty` for other shapes. */
export function toLoadState<T, E extends AppError>(
  result: Result<T, E>,
  isEmpty: (data: T) => boolean = (data) => Array.isArray(data) && data.length === 0
): LoadState<T, E> {
  if (!result.ok) return { status: 'error', error: result.error };
  return isEmpty(result.data) ? { status: 'empty' } : { status: 'success', data: result.data };
}
