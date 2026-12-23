// Recognising Postgres errors by their standard SQLSTATE code.
// Drizzle wraps the driver's error (postgres-js in prod, PGlite locally) in a
// DrizzleQueryError and keeps the original in `.cause`, so walk that chain.

const UNIQUE_VIOLATION = "23505";

type PgErrorLike = { code?: unknown; constraint?: unknown; constraint_name?: unknown; cause?: unknown };

/**
 * True if `error` is "duplicate key value violates unique constraint".
 * Pass `constraint` (e.g. "users_username_unique") to match only that one,
 * so a clash on some other unique column isn't misreported.
 */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  for (let e = error, depth = 0; e && typeof e === "object" && depth < 5; depth++) {
    const err = e as PgErrorLike;
    if (err.code === UNIQUE_VIOLATION) {
      // postgres-js calls it `constraint_name`, PGlite `constraint`.
      const name = err.constraint_name ?? err.constraint;
      return constraint === undefined || name === constraint;
    }
    e = err.cause;
  }
  return false;
}
