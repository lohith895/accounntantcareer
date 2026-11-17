// AccountantsCareer.com — Authentication & JWT Engine
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

const JWT_SECRET = process.env.JWT_SECRET || "accountantscareer-super-secret-jwt-key-2026-production-ready-secure";
const key = new TextEncoder().encode(JWT_SECRET);

export const AUTH_COOKIE_NAME = "ac_auth_token";

export interface TokenPayload {
  userId: string;
  email: string;
  role: "APPLICANT" | "EMPLOYER" | "HR_RECRUITER" | "ADMIN";
  fullName: string;
  associatedId?: string; // applicantId, employerId, or hrId
}

/**
 * Hash raw password using bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Verify plaintext password against hashed password
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate signed JWT valid for 7 days
 */
export async function signAuthToken(payload: TokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key);
}

/**
 * Verify and decode JWT token
 */
export async function verifyAuthToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, key);
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}

/**
 * Extract auth user in Server Components / Route Handlers
 */
export async function getServerAuthUser(): Promise<TokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifyAuthToken(token);
  } catch {
    return null;
  }
}

/**
 * Extract auth user from NextRequest (for middleware / API routes)
 */
export async function getRequestAuthUser(req: NextRequest): Promise<TokenPayload | null> {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value ||
    req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  return await verifyAuthToken(token);
}

