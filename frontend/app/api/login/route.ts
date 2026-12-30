import {
  SESSION_SECONDS,
  createSession,
  passwordMatches,
  safeNext,
  seeOther,
  sessionCookie,
} from "@/lib/auth";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const next = safeNext(form?.get("next"));
  const candidate = form?.get("password");
  if (typeof candidate !== "string" || !passwordMatches(candidate)) {
    // Slow down guessing a little; the real protection is a long password.
    await new Promise((r) => setTimeout(r, 500));
    return seeOther(`/login?error=1&next=${encodeURIComponent(next)}`);
  }
  const res = seeOther(next);
  res.headers.append(
    "Set-Cookie",
    sessionCookie(req, createSession(), SESSION_SECONDS),
  );
  return res;
}
