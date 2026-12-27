"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertIcon, ArrowRightIcon, ShieldCheckIcon } from "../Icons";
import { useToast } from "../ToastProvider";

const DEMO_ACCOUNTS = [
  {
    label: "Customer demo",
    email: "demo@biteboard.app",
    password: "demo1234",
    note: "Orders, delivered items to review and existing reviews",
  },
  {
    label: "Moderator",
    email: "admin@biteboard.app",
    password: "admin1234",
    note: "Opens the moderation dashboard with a reported review",
  },
] as const;

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signupHref = next !== "/" ? `/signup?next=${encodeURIComponent(next)}` : "/signup";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError("Enter your email and password to log in.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => null)) as
        | { error?: string; user?: { name: string } }
        | null;
      if (!res.ok) {
        setError(data?.error ?? "We couldn't log you in right now. Please try again.");
        setBusy(false);
        return;
      }
      const firstName = (data?.user?.name ?? "").split(" ")[0];
      toast(firstName ? `Welcome back, ${firstName}!` : "Welcome back!", "success");
      router.push(next);
      router.refresh();
    } catch {
      setError("We couldn't reach BiteBoard. Check your connection and try again.");
      setBusy(false);
    }
  }

  function fillDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  }

  return (
    <div>
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
        >
          <AlertIcon size={18} className="mt-0.5 shrink-0" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="label">
            Email address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            maxLength={120}
            placeholder="you@example.com"
            className="field"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="label mb-0">
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="text-xs font-semibold text-flame transition-colors hover:text-flame-dark"
              aria-pressed={showPassword}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            maxLength={72}
            placeholder="Enter your password"
            className="field"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-flame text-sm font-bold text-white shadow-[var(--shadow-float)] transition-colors hover:bg-flame-dark disabled:opacity-70"
        >
          {busy ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Logging in…
            </>
          ) : (
            <>
              Log in
              <ArrowRightIcon size={17} />
            </>
          )}
        </button>
      </form>

      {/* Demo accounts */}
      <div className="mt-7 rounded-2xl border border-dashed border-line-dark bg-cream/70 p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
          <ShieldCheckIcon size={14} className="text-basil" />
          Demo accounts
        </p>
        <ul className="mt-3 space-y-2.5">
          {DEMO_ACCOUNTS.map((account) => (
            <li
              key={account.email}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink">{account.label}</p>
                <p className="mt-0.5 break-all text-[11px] text-ink-soft">
                  {account.email} · {account.password}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">{account.note}</p>
              </div>
              <button
                type="button"
                onClick={() => fillDemo(account)}
                className="h-9 shrink-0 rounded-full border border-line bg-white px-4 text-xs font-bold text-ink transition-colors hover:border-flame hover:text-flame"
              >
                Use
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-6 text-center text-sm text-ink-soft">
        New to BiteBoard?{" "}
        <Link href={signupHref} className="font-bold text-flame hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
