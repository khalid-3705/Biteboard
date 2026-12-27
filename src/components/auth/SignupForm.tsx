"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { cn } from "@/lib/format";
import { AlertIcon, ArrowRightIcon, CheckIcon } from "../Icons";
import { useToast } from "../ToastProvider";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STRENGTH_LABELS = ["Too short", "Weak", "Good", "Strong"] as const;
const STRENGTH_BARS = ["bg-line-dark", "bg-gold", "bg-ember", "bg-basil"] as const;

function passwordScore(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (pw.length >= 12 && /[^A-Za-z0-9]/.test(pw)) score += 1;
  return Math.min(3, score);
}

export function SignupForm({ next }: { next: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loginHref = next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login";
  const score = passwordScore(password);
  const passwordsMatch = confirm.length > 0 && confirm === password;

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Please enter your name (at least 2 characters).";
    else if (name.trim().length > 60) next.name = "That name is too long.";
    if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address, like you@example.com.";
    if (password.length < 8) next.password = "Password must be at least 8 characters long.";
    else if (password.length > 72) next.password = "Password must be 72 characters or fewer.";
    if (confirm !== password) next.confirm = "Passwords don't match yet.";
    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      window.setTimeout(() => document.getElementById(`signup-${firstError}`)?.focus(), 0);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { error?: string; user?: { name: string } }
        | null;
      if (!res.ok) {
        setFormError(data?.error ?? "We couldn't create your account right now. Please try again.");
        if (res.status === 409) setErrors({ email: data?.error ?? "That email is already registered." });
        setBusy(false);
        return;
      }
      const firstName = (data?.user?.name ?? name.trim()).split(" ")[0];
      toast(`Welcome to BiteBoard, ${firstName}!`, "success");
      router.push(next);
      router.refresh();
    } catch {
      setFormError("We couldn't reach BiteBoard. Check your connection and try again.");
      setBusy(false);
    }
  }

  const inputClass = (key: string) =>
    cn("field", errors[key] && "border-danger focus:border-danger focus:ring-danger/10");
  const clear = (key: string) => {
    setFormError(null);
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  return (
    <div>
      {formError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
        >
          <AlertIcon size={18} className="mt-0.5 shrink-0" />
          <span className="leading-relaxed">{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="label">
            Full name
          </label>
          <input
            id="signup-name"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clear("name");
            }}
            maxLength={60}
            placeholder="e.g. Ananya Rao"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "signup-name-error" : undefined}
            className={inputClass("name")}
          />
          {errors.name && (
            <p id="signup-name-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="signup-email" className="label">
            Email address
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clear("email");
            }}
            maxLength={120}
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "signup-email-error" : undefined}
            className={inputClass("email")}
          />
          {errors.email && (
            <p id="signup-email-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="signup-password" className="label mb-0">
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
            id="signup-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clear("password");
              if (confirm) clear("confirm");
            }}
            maxLength={72}
            placeholder="At least 8 characters"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "signup-password-error" : "signup-password-hint"}
            className={inputClass("password")}
          />
          {errors.password ? (
            <p id="signup-password-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
              {errors.password}
            </p>
          ) : (
            <div id="signup-password-hint" className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 gap-1" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      password.length > 0 && i < Math.max(1, score)
                        ? STRENGTH_BARS[score]
                        : "bg-cream-dark"
                    )}
                  />
                ))}
              </div>
              <span className="w-16 text-right text-[11px] font-semibold text-muted">
                {password.length === 0 ? "8+ characters" : STRENGTH_LABELS[score]}
              </span>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="signup-confirm" className="label">
            Confirm password
          </label>
          <div className="relative">
            <input
              id="signup-confirm"
              name="confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                clear("confirm");
              }}
              maxLength={72}
              placeholder="Re-enter your password"
              aria-invalid={Boolean(errors.confirm)}
              aria-describedby={errors.confirm ? "signup-confirm-error" : undefined}
              className={cn(inputClass("confirm"), passwordsMatch && "pr-11")}
            />
            {passwordsMatch && (
              <span
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-basil"
                aria-hidden
              >
                <CheckIcon size={18} />
              </span>
            )}
          </div>
          {errors.confirm && (
            <p id="signup-confirm-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
              {errors.confirm}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-flame text-sm font-bold text-white shadow-[var(--shadow-float)] transition-colors hover:bg-flame-dark disabled:opacity-70"
        >
          {busy ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Creating your account…
            </>
          ) : (
            <>
              Create account
              <ArrowRightIcon size={17} />
            </>
          )}
        </button>
      </form>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
        By creating an account you agree to BiteBoard&apos;s demo terms. We&apos;ll only use your
        email to log you in.
      </p>

      <p className="mt-5 text-center text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href={loginHref} className="font-bold text-flame hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
