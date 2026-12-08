import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Shared by the app and scripts/create-user.mts (no server-only import here).
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(password, salt, 64).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

const DUMMY = hashPassword("dummy-password-for-timing");

/** Always does one scrypt, even when the user doesn't exist, so timing doesn't reveal valid usernames. */
export function verifyPassword(password: string, stored: string | undefined) {
  const [scheme, salt, hash] = (stored ?? DUMMY).split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected) && stored !== undefined;
}
