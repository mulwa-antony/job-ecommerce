import crypto from 'node:crypto';
import type { AdminAuthStatus, StoreData } from '../src/shared/types.ts';
import { hashPassword, timingSafeStringMatch, verifyPasswordHash } from './storeLogic.ts';

interface SessionEntry {
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const sessions = new Map<string, SessionEntry>();

function cleanupExpiredSessions(): void {
  const now = Date.now();
  for (const [token, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) {
      sessions.delete(token);
    }
  }
}

export function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+([a-f0-9]{64})$/i);
  return match ? match[1] : null;
}

export function isSessionValid(authHeader: string | undefined): boolean {
  cleanupExpiredSessions();
  const token = extractBearerToken(authHeader);
  if (!token) return false;
  const entry = sessions.get(token);
  return Boolean(entry && entry.expiresAt > Date.now());
}

export function createSessionToken(): string {
  cleanupExpiredSessions();
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, { createdAt: now, expiresAt: now + SESSION_TTL_MS });
  return token;
}

export function revokeSessionToken(authHeader: string | undefined): void {
  const token = extractBearerToken(authHeader);
  if (token) {
    sessions.delete(token);
  }
}

export function getAdminAuthStatus(
  store: StoreData,
  authHeader: string | undefined,
): AdminAuthStatus {
  const envPasscode = getEnvAdminPasscode();
  const authenticated = isSessionValid(authHeader);

  if (envPasscode.length > 0) {
    return { mode: 'env', configured: true, authenticated };
  }
  if (store.adminPasswordHash) {
    return { mode: 'password', configured: true, authenticated };
  }
  return { mode: 'setup', configured: false, authenticated: false };
}

export function verifyAdminPassword(store: StoreData, password: string): boolean {
  const envPasscode = getEnvAdminPasscode();
  if (envPasscode.length > 0) {
    return timingSafeStringMatch(password, envPasscode);
  }
  if (!store.adminPasswordHash) {
    return false;
  }
  return verifyPasswordHash(password, store.adminPasswordHash);
}

export function claimInitialAdminPassword(
  store: StoreData,
  password: string,
): { ok: true; nextStore: StoreData; token: string } | { ok: false; status: number; error: string } {
  if (getEnvAdminPasscode().length > 0) {
    return { ok: false, status: 403, error: 'Admin passcode is managed by environment configuration.' };
  }
  if (store.adminPasswordHash) {
    return { ok: false, status: 409, error: 'Admin password has already been claimed. Please sign in.' };
  }
  const trimmed = password.trim();
  if (trimmed.length < 8) {
    return { ok: false, status: 400, error: 'Password must be at least 8 characters.' };
  }
  if (trimmed.length > 128) {
    return { ok: false, status: 400, error: 'Password must be 128 characters or fewer.' };
  }

  const nextStore: StoreData = {
    ...store,
    adminPasswordHash: hashPassword(trimmed),
  };
  const token = createSessionToken();
  return { ok: true, nextStore, token };
}
