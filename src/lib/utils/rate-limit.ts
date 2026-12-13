import { RateLimitError } from "./errors";

interface RateBucket {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateBucket>();

/**
 * Sliding-window in-memory rate limiter for single-node protection.
 * Can be backed by Redis in multi-instance deployments.
 */
export function enforceRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): void {
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (existing.count >= maxRequests) {
    throw new RateLimitError();
  }

  existing.count += 1;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}
