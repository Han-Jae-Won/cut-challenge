import type { ChallengePayload } from './types';

const VALID_OBJECT_MIN = 1;
const VALID_OBJECT_MAX = 14;
const TARGET_MIN = 15;
const TARGET_MAX = 85;
const MAX_NICKNAME_LEN = 8;

/**
 * Lightweight 16-bit FNV-1a checksum encoded as 4 base36/hex chars.
 * Prevents casual URL tampering (explicitly documented as MVP anti-tamper).
 */
function computeChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) & 0xffff).toString(16).padStart(4, '0');
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64url: string): string {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function sanitizeNickname(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().slice(0, MAX_NICKNAME_LEN);
  return cleaned.length > 0 ? cleaned : undefined;
}

/** Encodes a ChallengePayload into a compact base64url string with checksum */
export function encodeChallenge(payload: ChallengePayload): string {
  const core: Record<string, number | string> = {
    v: 1,
    o: Math.round(payload.o),
    t: Math.round(payload.t),
    s: Math.round(payload.s),
    e: Math.max(0, Math.round(payload.e)),
    r: Math.max(1, Math.round(payload.r)),
  };
  const nick = sanitizeNickname(payload.n);
  if (nick) {
    core.n = nick;
  }
  const coreJson = JSON.stringify(core);
  const k = computeChecksum(coreJson);
  return utf8ToBase64Url(`${coreJson}|${k}`);
}

/**
 * Decodes and validates a challenge token from `?c=...`.
 * Returns null if malformed, invalid range, or checksum mismatch.
 */
export function decodeChallenge(token: string): ChallengePayload | null {
  try {
    if (!token || token.length > 260) return null;
    const raw = base64UrlToUtf8(token);
    const sepIndex = raw.lastIndexOf('|');
    if (sepIndex <= 0) return null;

    const coreJson = raw.slice(0, sepIndex);
    const checksum = raw.slice(sepIndex + 1);
    if (computeChecksum(coreJson) !== checksum) return null;

    const parsed = JSON.parse(coreJson) as Partial<ChallengePayload>;
    if (parsed.v !== 1) return null;
    if (
      typeof parsed.o !== 'number' ||
      !Number.isInteger(parsed.o) ||
      parsed.o < VALID_OBJECT_MIN ||
      parsed.o > VALID_OBJECT_MAX
    ) {
      return null;
    }
    if (
      typeof parsed.t !== 'number' ||
      !Number.isInteger(parsed.t) ||
      parsed.t < TARGET_MIN ||
      parsed.t > TARGET_MAX
    ) {
      return null;
    }
    if (
      typeof parsed.s !== 'number' ||
      !Number.isInteger(parsed.s) ||
      (parsed.s !== 1 && parsed.s !== 2 && parsed.s !== 3)
    ) {
      return null;
    }
    if (
      typeof parsed.e !== 'number' ||
      !Number.isInteger(parsed.e) ||
      parsed.e < 0 ||
      parsed.e > 1000
    ) {
      return null;
    }
    if (
      typeof parsed.r !== 'number' ||
      !Number.isInteger(parsed.r) ||
      parsed.r < 1 ||
      parsed.r > 999
    ) {
      return null;
    }

    const result: ChallengePayload = {
      v: 1,
      o: parsed.o,
      t: parsed.t,
      s: parsed.s,
      e: parsed.e,
      r: parsed.r,
    };

    if (typeof parsed.n === 'string') {
      const nick = sanitizeNickname(parsed.n);
      if (nick) result.n = nick;
    }

    return result;
  } catch {
    return null;
  }
}

/** Builds a full shareable URL using the current page origin & path */
export function buildChallengeUrl(payload: ChallengePayload, baseUrl?: string): string {
  const origin =
    baseUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://cut-challenge.vercel.app/');
  const token = encodeChallenge(payload);
  const sep = origin.includes('?') ? '&' : '?';
  return `${origin}${sep}c=${token}`;
}

/** Reads `?c=` from current URL query string, distinguishing missing vs invalid */
export function readChallengeFromUrl(search?: string): {
  present: boolean;
  payload: ChallengePayload | null;
} {
  const qs =
    search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(qs);
  const token = params.get('c');
  if (!token) {
    return { present: false, payload: null };
  }
  return { present: true, payload: decodeChallenge(token) };
}
