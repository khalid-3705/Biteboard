"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertIcon, CheckIcon } from "../Icons";
import { useToast } from "../ToastProvider";

export function ProfileForm({
  initialName,
  email,
}: {
  initialName: string;
  email: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const trimmed = name.trim();
  const unchanged = trimmed === initialName;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSaved(false);
    if (trimmed.length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (trimmed.length > 60) {
      setError("That name is too long.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.status === 401) {
        router.push("/login?next=%2Faccount");
        return;
      }
      if (!res.ok) {
        setError(data?.error ?? "We couldn't update your profile right now. Please try again.");
        setBusy(false);
        return;
      }
      setSaved(true);
      toast("Profile updated. Your new name will show on future reviews.", "success");
      router.refresh();
      setBusy(false);
    } catch {
      setError("We couldn't reach BiteBoard. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2.5 text-xs font-semibold text-danger"
        >
          <AlertIcon size={15} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <div>
        <label htmlFor="profile-name" className="label">
          Display name
        </label>
        <input
          id="profile-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
            setError(null);
          }}
          maxLength={60}
          autoComplete="name"
          aria-invalid={Boolean(error)}
          className="field"
        />
        <p className="mt-1.5 text-xs text-muted">
          Shown on your reviews. Use the name other people know you by.
        </p>
      </div>

      <div>
        <label htmlFor="profile-email" className="label">
          Email address
        </label>
        <input
          id="profile-email"
          value={email}
          readOnly
          disabled
          className="field cursor-not-allowed bg-cream text-muted"
        />
        <p className="mt-1.5 text-xs text-muted">
          Your email is used to log in and can&apos;t be changed in this demo.
        </p>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={busy || unchanged || trimmed.length < 2}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white transition-colors hover:bg-flame disabled:cursor-not-allowed disabled:bg-cream-dark disabled:text-muted"
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-basil">
            <CheckIcon size={15} />
            Saved
          </span>
        )}
      </div>
    </form>
  );
}
