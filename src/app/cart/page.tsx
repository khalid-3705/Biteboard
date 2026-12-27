import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review the dishes in your BiteBoard cart before checking out.",
};

export default async function CartPage() {
  const user = await getSessionUser();
  return <CartView isLoggedIn={Boolean(user)} />;
}
