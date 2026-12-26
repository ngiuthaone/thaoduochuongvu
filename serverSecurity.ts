import type { NextFunction, Request, Response } from "express";

const CSP_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: https:",
  "connect-src 'self' https://*.supabase.co",
  "manifest-src 'self'",
].join("; ");

export const CONTENT_SECURITY_POLICY = CSP_POLICY;
export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=()";

/**
 * Baseline HTTP security headers for every response. The same static header
 * values are also configured in vercel.json so Vercel-served static files
 * (which bypass the Node handler) receive them too.
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", PERMISSIONS_POLICY);
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");

  if (process.env.NODE_ENV === "production") {
    res.setHeader("Content-Security-Policy", CSP_POLICY);
    // HSTS only on responses served over HTTPS. req.secure respects the
    // configured trust proxy, so local HTTP verification is not pinned.
    if (req.secure) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
  }

  // Keep admin and API surfaces out of search indexes.
  if (req.path === "/admin" || req.path.startsWith("/admin/") || req.path.startsWith("/api/")) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  }

  next();
}

export function getClientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export interface RateLimitOptions {
  /** How long a window lasts. */
  windowMs: number;
  /** Maximum requests allowed per window. */
  max: number;
  /** Prefix that isolates this limiter's bucket namespace. */
  keyPrefix: string;
  /** JSON error shown when the limit is exceeded. */
  message: string;
  /** Optional custom identity; return null to skip counting the request. */
  keyGenerator?: (req: Request) => string | null;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();
let lastSweepAt = 0;
const MAX_BUCKETS = 10000;

function sweepBuckets(now: number) {
  if (now - lastSweepAt < 60_000 && buckets.size < MAX_BUCKETS) return;
  lastSweepAt = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Bound memory even if an attacker rotates identities faster than the window.
  if (buckets.size >= MAX_BUCKETS) {
    const oldest = Array.from(buckets.entries())
      .sort((a, b) => a[1].resetAt - b[1].resetAt)
      .slice(0, Math.ceil(buckets.size / 2));
    for (const [key] of oldest) buckets.delete(key);
  }
}

function getBucketKey(req: Request, options: RateLimitOptions): string | null {
  const identity = options.keyGenerator
    ? options.keyGenerator(req)
    : getClientIp(req);
  if (!identity) return null;
  return `${options.keyPrefix}:${identity.slice(0, 128)}`;
}

/**
 * In-memory fixed-window limiter with standard RateLimit-* headers and a
 * Retry-After header on 429 responses.
 *
 * Note: memory is per server instance. On Vercel each warm Lambda keeps its
 * own counters, which still stops single-client floods and brute-force runs
 * hitting the same instance; a distributed store is needed for a strict
 * global quota across all instances.
 */
export function createRateLimiter(options: RateLimitOptions) {
  return function rateLimit(req: Request, res: Response, next: NextFunction) {
    const now = Date.now();
    sweepBuckets(now);

    const key = getBucketKey(req, options);
    if (!key) {
      next();
      return;
    }

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    const remaining = Math.max(0, options.max - bucket.count);

    res.setHeader("RateLimit-Limit", String(options.max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (bucket.count > options.max) {
      res.setHeader("Retry-After", String(resetSeconds));
      res.status(429).json({ success: false, error: options.message });
      return;
    }

    next();
  };
}

/**
 * Defense-in-depth CSRF guard for cookie-authenticated admin mutations.
 * Browsers always send Origin on cross-site and same-origin non-GET requests;
 * non-browser clients without an Origin header are allowed because they do
 * not carry ambient browser cookies.
 */
export function requireSameOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }

  try {
    const originHost = new URL(origin).host;
    const requestHost = String(req.headers["x-forwarded-host"] || req.headers.host || "");
    if (originHost && originHost === requestHost) {
      next();
      return;
    }
  } catch {
    // Malformed Origin falls through to rejection below.
  }

  res.status(403).json({ success: false, error: "Yêu cầu bị từ chối vì nguồn không hợp lệ." });
}
