import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { getSessionUser } from "@/lib/auth";
import { safeNextPath } from "@/lib/format";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Join BiteBoard to order from Bengaluru's best-loved restaurants and share verified reviews.",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const sp = await searchParams;
  const rawNext = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = safeNextPath(rawNext, "/");

  const user = await getSessionUser();
  if (user) redirect(next);

  return (
    <AuthShell
      eyebrow="Join BiteBoard"
      title="Create your account"
      subtitle="It takes less than a minute. Then you can order, track deliveries and have your say with verified reviews."
    >
      <SignupForm next={next} />
    </AuthShell>
  );
}
