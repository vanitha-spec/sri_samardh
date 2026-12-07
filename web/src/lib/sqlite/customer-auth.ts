import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import type { CustomerProfile } from "@/lib/types";
import {
  clearCustomerLoginAttempts,
  consumeCustomerLoginAttempt,
  findCustomerByEmail,
  getAppSecret,
  getCustomerById,
} from "./database";

export const CUSTOMER_COOKIE_NAME = "sri-samardh-customer";
const SESSION_DURATION_SECONDS = 30 * 24 * 60 * 60;
const dummySalt = Buffer.alloc(16, 0x5a);
const dummyHash = scryptSync("not-a-customer-password", dummySalt, 64);

export function hashCustomerPassword(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function authenticateCustomer(email: string, password: string, ip: string) {
  const attempt = consumeCustomerLoginAttempt(ip, email);
  if (!attempt.allowed) return null;

  const customer = findCustomerByEmail(email);
  const [scheme, saltHex, hashHex, extra] = customer?.password_hash.split("$") ?? [];
  const validHash =
    scheme === "scrypt" &&
    extra === undefined &&
    /^[a-f0-9]{32}$/i.test(saltHex ?? "") &&
    /^[a-f0-9]{128}$/i.test(hashHex ?? "");
  const salt = validHash ? Buffer.from(saltHex, "hex") : dummySalt;
  const expected = validHash ? Buffer.from(hashHex, "hex") : dummyHash;
  const actual = scryptSync(password, salt, 64);
  const passwordMatches = timingSafeEqual(actual, expected);

  if (!customer || !validHash || !passwordMatches) return null;
  clearCustomerLoginAttempts(attempt.keyHash);
  return {
    id: customer.id,
    full_name: customer.full_name,
    email: customer.email,
    phone: customer.phone,
    address: customer.address,
  };
}

function sessionSignature(customerId: string, expiration: string) {
  return createHmac("sha256", getAppSecret("customer_session_secret"))
    .update(`customer:${customerId}:${expiration}`)
    .digest("base64url");
}

function signaturesMatch(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function getCustomerFromToken(token: string | undefined): CustomerProfile | null {
  if (!token) return null;
  const [customerId, expiration, signature, extra] = token.split(".");
  if (
    !customerId ||
    !expiration ||
    !signature ||
    extra !== undefined ||
    !/^\d+$/.test(expiration) ||
    Number(expiration) <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }
  if (!signaturesMatch(signature, sessionSignature(customerId, expiration))) return null;
  return getCustomerById(customerId);
}

export function getCustomerFromRequest(request: NextRequest) {
  return getCustomerFromToken(request.cookies.get(CUSTOMER_COOKIE_NAME)?.value);
}

export function setCustomerSessionCookie(response: NextResponse, customerId: string) {
  const expiration = String(Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS);
  const signature = sessionSignature(customerId, expiration);
  response.cookies.set(CUSTOMER_COOKIE_NAME, `${customerId}.${expiration}.${signature}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearCustomerSessionCookie(response: NextResponse) {
  response.cookies.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}
