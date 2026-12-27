import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { getSessionUser } from "@/lib/auth";
import { safeNextPath } from "@/lib/format";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to BiteBoard to track orders, write verified reviews and manage your profile.",
};

export default async function LoginPage({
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
      eyebrow="Welcome back"
      title="Log in to BiteBoard"
      subtitle="Pick up where you left off — track orders, review your deliveries and discover your next favourite place."
    >
      <LoginForm next={next} />
    </AuthShell>
  );
}
