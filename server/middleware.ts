import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { SafeUser, UserRole } from './types.js';
import { getSnapshot } from './db.js';

export const SESSION_COOKIE_NAME = 'ccs_session';
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
export const USER_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 1 week (7 days)

// Keep JWT secret strictly in server memory fallback if env var is unset
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  return process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : EPHEMERAL_SECRET;
}

export function getSessionTtlSeconds(role: UserRole): number {
  return role === 'admin' ? ADMIN_SESSION_TTL_SECONDS : USER_SESSION_TTL_SECONDS;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
  iat?: number;
  exp?: number;
}

export function signToken(user: SafeUser): { token: string; expiresInSeconds: number; expiresAt: string } {
  const expiresInSeconds = getSessionTtlSeconds(user.role);
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  };
  const token = jwt.sign(payload, getJwtSecret(), { expiresIn: expiresInSeconds });
  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
  return { token, expiresInSeconds, expiresAt };
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return Boolean(req.secure || proto === 'https' || process.env.VERCEL || process.env.NODE_ENV === 'production');
}

function serializeCookie(name: string, value: string, maxAgeSeconds: number, secure: boolean): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export function setSessionCookie(req: Request, res: Response, token: string, role: UserRole): void {
  const maxAge = getSessionTtlSeconds(role);
  res.setHeader('Set-Cookie', serializeCookie(SESSION_COOKIE_NAME, token, maxAge, isHttpsRequest(req)));
}

export function clearSessionCookie(req: Request, res: Response): void {
  res.setHeader('Set-Cookie', serializeCookie(SESSION_COOKIE_NAME, '', 0, isHttpsRequest(req)));
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header || typeof header !== 'string') return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export interface AuthenticatedRequest extends Request {
  auth?: JwtPayload;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token.length > 0 ? token : null;
  }
  return null;
}

function extractToken(req: Request): { token: string | null; fromCookie: boolean } {
  const bearer = extractBearerToken(req);
  if (bearer) return { token: bearer, fromCookie: false };
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.trim().length > 0) {
    return { token: cookieToken.trim(), fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

/**
 * Protects cookie-authenticated state-changing requests against cross-site request forgery.
 */
export function verifyCookieCsrf(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    next();
    return;
  }
  const { fromCookie } = extractToken(req);
  if (!fromCookie) {
    next();
    return;
  }
  // Custom header cannot be attached by cross-site simple form/fetch requests without CORS preflight
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    next();
    return;
  }
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || String(req.headers.host || '').trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // Invalid origin header falls through to reject
    }
  }
  res.status(403).json({ error: 'Cross-site request blocked.' });
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const { token } = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
      if (decoded && typeof decoded.sub === 'string') {
        const db = getSnapshot();
        const user = db.users.find((u) => u.id === decoded.sub);
        if (user && user.isActive) {
          req.auth = {
            sub: user.id,
            email: user.email,
            role: user.role,
            name: user.name,
            iat: decoded.iat,
            exp: decoded.exp,
          };
        }
      }
    } catch {
      // Ignore invalid token on optional route
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, fromCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
    if (!decoded || typeof decoded.sub !== 'string') {
      if (fromCookie) clearSessionCookie(req, res);
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    const db = getSnapshot();
    const user = db.users.find((u) => u.id === decoded.sub);
    if (!user) {
      if (fromCookie) clearSessionCookie(req, res);
      res.status(401).json({ error: 'Account not found. Please sign in again.' });
      return;
    }
    if (!user.isActive) {
      if (fromCookie) clearSessionCookie(req, res);
      res.status(403).json({ error: 'Your account has been deactivated. Please contact the studio.' });
      return;
    }
    req.auth = {
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      iat: decoded.iat,
      exp: decoded.exp,
    };
    next();
  } catch {
    if (fromCookie) clearSessionCookie(req, res);
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges are required.' });
      return;
    }
    next();
  });
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.path}:${req.ip || req.socket.remoteAddress || 'unknown'}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || now > existing.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    existing.count += 1;
    next();
  };
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'item';
}

export function toSafeUser<T extends { passwordHash?: string }>(user: T): Omit<T, 'passwordHash'> {
  const { passwordHash: _removed, ...rest } = user;
  return rest;
}
