import { problem } from "@/server/http/problem";

/**
 * A small fixed-window limiter, in memory.
 *
 * Deliberately not Redis. This product runs as a single Next.js instance for one
 * family (docs/05), so a shared store would be infrastructure bought for a
 * problem we do not have. What this *does* stop is the thing that actually
 * threatens us: someone hammering the unauthenticated invitation or sign-in
 * routes from one machine.
 *
 * Its two honest limits, written down so nobody assumes otherwise:
 *   1. It resets on deploy, and each serverless instance counts separately.
 *      For abuse that arrives in bursts from one place, that is still enough.
 *   2. It is keyed on a client IP we take from proxy headers, which a
 *      determined attacker can rotate. It raises the cost; it is not a wall.
 *
 * When either stops being true — more than one instance, or real traffic — this
 * is the single file to swap for a shared counter.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

// Without this the map grows for every IP that ever knocked.
function sweep(now: number): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export function rateLimit(
  key: string,
  options: { limit: number; windowSeconds: number },
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowSeconds * 1000 });
    return { ok: true, remaining: options.limit - 1, retryAfterSeconds: 0 };
  }

  existing.count++;
  if (existing.count > options.limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return {
    ok: true,
    remaining: options.limit - existing.count,
    retryAfterSeconds: 0,
  };
}

/**
 * Guard a route. Returns a 429 response to hand straight back, or null to carry
 * on. `scope` keeps unrelated routes from sharing a counter.
 */
export function guard(
  scope: string,
  identifier: string,
  options: { limit: number; windowSeconds: number },
): Response | null {
  const result = rateLimit(`${scope}:${identifier}`, options);
  if (result.ok) return null;

  const response = problem.tooMany();
  response.headers.set("Retry-After", String(result.retryAfterSeconds));
  return response;
}

/** Reset everything. Tests only. */
export function __resetRateLimits(): void {
  buckets.clear();
  lastSweep = Date.now();
}
