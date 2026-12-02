import { SignJWT, jwtVerify } from "jose";
import type { User } from "@/types/auth";

export const AUTH_COOKIE = "ecobid_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24;
const REMEMBERED_DURATION_SECONDS = 60 * 60 * 24 * 30;

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export function assertAuthConfigured() {
  getJwtSecret();
}

export async function createAuthToken(user: User, rememberMe: boolean) {
  const duration = rememberMe
    ? REMEMBERED_DURATION_SECONDS
    : SESSION_DURATION_SECONDS;

  const token = await new SignJWT({
    role: user.role,
    fullName: user.fullName,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${duration}s`)
    .sign(getJwtSecret());

  return { token, duration };
}

export async function verifyAuthToken(token: string) {
  const { payload } = await jwtVerify(token, getJwtSecret());
  if (
    typeof payload.sub !== "string" ||
    (payload.role !== "HOUSEHOLD" && payload.role !== "RECYCLER")
  ) {
    throw new Error("Invalid authentication token");
  }
  return { userId: payload.sub, role: payload.role };
}
