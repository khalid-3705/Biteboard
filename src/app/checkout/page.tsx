import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Enter your delivery details and place your BiteBoard order.",
};

export default async function CheckoutPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/checkout")}`);
  }
  return <CheckoutForm user={{ name: user.name, email: user.email }} />;
}
