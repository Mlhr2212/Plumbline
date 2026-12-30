// Single-operator sign-in. One shared password (PLUMBLINE_UI_PASSWORD) buys a
// signed, expiring, HttpOnly cookie. Server only — never import from a client
// component. Without a password configured nobody can sign in, so the UI is
// read-only.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "plumbline_session";
export const SESSION_SECONDS = 12 * 60 * 60;

const password = () => process.env.PLUMBLINE_UI_PASSWORD ?? "";

export const signInConfigured = () => password() !== "";

// Keyed on both secrets, so rotating either one signs everyone out.
function sign(value: string): Buffer {
  const key = JSON.stringify([
    password(),
    process.env.PLUMBLINE_API_KEY ?? "",
  ]);
  return createHmac("sha256", key).update(value).digest();
}

export function passwordMatches(candidate: string): boolean {
  // Compare fixed-length digests: constant time, whatever the input length.
  return (
    signInConfigured() &&
    timingSafeEqual(sign(`password:${candidate}`), sign(`password:${password()}`))
  );
}

export function createSession(now = Date.now()): string {
  const expires = String(now + SESSION_SECONDS * 1000);
  return `${expires}.${sign(`session:${expires}`).toString("hex")}`;
}

export function sessionValid(
  token: string | undefined,
  now = Date.now(),
): boolean {
  if (!signInConfigured() || !token) return false;
  const match = /^(\d{1,15})\.([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const [, expires, mac] = match;
  return (
    timingSafeEqual(Buffer.from(mac, "hex"), sign(`session:${expires}`)) &&
    Number(expires) > now
  );
}

export async function isSignedIn(): Promise<boolean> {
  return sessionValid((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Only plain in-app paths may be redirect targets after signing in. */
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?!\/)[\w/-]*$/.test(next)
    ? next
    : "/";
}

/** 303 with a relative Location: behind HOSTNAME=0.0.0.0 the request URL is
 *  not the address the visitor used, so an absolute redirect would break. */
export function seeOther(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

/** Set (or, with maxAge 0, clear) the session cookie. Secure is only added on
 *  HTTPS, because browsers drop Secure cookies on the plain-HTTP deployment. */
export function sessionCookie(req: Request, token: string, maxAge: number) {
  const proto =
    req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol;
  return [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
    ...(proto.startsWith("https") ? ["Secure"] : []),
  ].join("; ");
}
