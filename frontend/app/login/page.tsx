import type { Metadata } from "next";
import { Section } from "@/components/Badges";
import { safeNext, signInConfigured } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <div className="mx-auto max-w-[360px] space-y-4 pt-8">
      <h1 className="text-[15px] font-semibold tracking-tight">Sign in</h1>
      <Section title="Operator access">
        {signInConfigured() ? (
          // Plain form post: works before (and without) client JavaScript.
          <form method="post" action="/api/login" className="space-y-3">
            <input type="hidden" name="next" value={safeNext(next)} />
            <label
              htmlFor="password"
              className="block text-[12px] text-muted"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              aria-describedby={error ? "login-error" : undefined}
              className="w-full rounded-md border border-border bg-bg px-3 py-2 text-[13px] text-text"
            />
            {error && (
              <p
                id="login-error"
                role="alert"
                className="text-[12px] text-critical"
              >
                That password is not right. Try again.
              </p>
            )}
            <button
              type="submit"
              className="w-full rounded-md bg-accent px-3 py-2 text-[12px] font-medium text-white transition-colors hover:bg-accent/90"
            >
              Sign in
            </button>
          </form>
        ) : (
          <p className="text-[12px] leading-relaxed text-muted">
            Sign in is not set up, so this dashboard is read-only. Set{" "}
            <span className="mono text-text">PLUMBLINE_UI_PASSWORD</span> on
            the server and restart it.
          </p>
        )}
      </Section>
    </div>
  );
}
