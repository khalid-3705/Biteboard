"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { trackEvent } from "@/lib/analytics";
import { cn, formatINR, round2, TAX_RATE } from "@/lib/format";
import { useCart } from "../CartProvider";
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BanknoteIcon,
  BikeIcon,
  CardIcon,
  ClockIcon,
  ShieldCheckIcon,
} from "../Icons";
import { useToast } from "../ToastProvider";

type PaymentMethod = "cod" | "card";

type OrderResponse = {
  error?: string;
  code?: string;
  orderId?: number;
  orderCode?: string;
  total?: number;
};

function Field({
  id,
  label,
  error,
  hint,
  optional,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function inputClass(error?: string): string {
  return cn("field", error && "border-danger focus:border-danger focus:ring-danger/10");
}

export function CheckoutForm({ user }: { user: { name: string; email: string } }) {
  const cart = useCart();
  const router = useRouter();
  const { toast } = useToast();

  const startedRef = useRef(false);
  const syncedRef = useRef(false);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const [syncing, setSyncing] = useState(true);
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [pincode, setPincode] = useState("");
  const [notes, setNotes] = useState("");

  const [method, setMethod] = useState<PaymentMethod>("cod");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [cardName, setCardName] = useState(user.name);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [paymentFailed, setPaymentFailed] = useState(false);
  const [needsCartFix, setNeedsCartFix] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const demoExpiry = useMemo(() => {
    const year = String((new Date().getFullYear() + 2) % 100).padStart(2, "0");
    return `12/${year}`;
  }, []);

  const hydrated = cart.hydrated;
  const hasItems = hydrated && cart.items.length > 0;

  // Fire checkout_started once, as soon as we know there is a cart to check out.
  useEffect(() => {
    if (!hydrated || startedRef.current) return;
    if (cart.items.length === 0) return;
    startedRef.current = true;
    trackEvent("checkout_started", {
      restaurantId: cart.restaurantId,
      restaurantName: cart.restaurantName,
      itemCount: cart.count,
      subtotal: cart.subtotal,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Refresh prices, stock and restaurant status from the server.
  useEffect(() => {
    if (!hydrated || syncedRef.current) return;
    if (cart.items.length === 0 || cart.restaurantId === null) return;
    syncedRef.current = true;
    const snapshot = {
      restaurantId: cart.restaurantId,
      items: cart.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
    };
    void cart.syncWithServer(snapshot).finally(() => setSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const unavailableItems = useMemo(
    () => cart.items.filter((i) => i.availability !== "available"),
    [cart.items]
  );
  const tax = round2(cart.subtotal * TAX_RATE);
  const total = round2(cart.subtotal + cart.deliveryFee + tax);

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next["delivery-name"] = "Enter the recipient's name.";
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, ""))) {
      next["delivery-phone"] = "Enter a valid 10-digit Indian mobile number.";
    }
    if (address.trim().length < 10) {
      next["delivery-address"] = "Enter your full address — house/flat, street and area.";
    }
    if (city.trim().length < 2) next["delivery-city"] = "Enter your city.";
    if (!/^\d{6}$/.test(pincode.trim())) next["delivery-pincode"] = "Enter a valid 6-digit pincode.";

    if (method === "card") {
      const digits = cardNumber.replace(/[\s-]/g, "");
      if (!/^\d{13,19}$/.test(digits)) next["card-number"] = "Enter a valid card number.";
      if (!/^(0[1-9]|1[0-2])\s*\/\s*\d{2}$/.test(expiry.trim())) {
        next["card-expiry"] = "Enter the expiry date as MM/YY.";
      }
      if (!/^\d{3,4}$/.test(cvv.trim())) next["card-cvv"] = "Enter the 3-digit CVV.";
    }
    return next;
  }

  function chooseMethod(next: PaymentMethod) {
    setMethod(next);
    setPaymentFailed(false);
    setSubmitError(null);
    setErrors((prev) => {
      const copy = { ...prev };
      for (const key of Object.keys(copy)) if (key.startsWith("card-")) delete copy[key];
      return copy;
    });
  }

  function fillTestCard(lastDigit: "2" | "4242") {
    setCardNumber(
      lastDigit === "2" ? "4000 0000 0000 0002" : "4242 4242 4242 4242"
    );
    setExpiry(demoExpiry);
    setCvv("123");
    if (!cardName.trim()) setCardName(name.trim() || user.name);
    setPaymentFailed(false);
    setSubmitError(null);
    setErrors((prev) => {
      const copy = { ...prev };
      for (const key of Object.keys(copy)) if (key.startsWith("card-")) delete copy[key];
      return copy;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!cart.restaurantAvailable || unavailableItems.length > 0) {
      setNeedsCartFix(true);
      setSubmitError(
        !cart.restaurantAvailable
          ? `${cart.restaurantName} is currently closed and not accepting orders.`
          : "Some items in your cart are out of stock. Update your cart to continue."
      );
      errorBannerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const nextErrors = validate();
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      if (method === "cod" && firstError.startsWith("card-")) setMethod("card");
      setSubmitError(null);
      window.setTimeout(() => document.getElementById(firstError)?.focus(), 0);
      return;
    }

    if (cart.restaurantId === null) return;

    setSubmitting(true);
    setSubmitError(null);
    setNeedsCartFix(false);

    const payload = {
      restaurantId: cart.restaurantId,
      items: cart.items
        .filter((i) => i.availability === "available")
        .map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
      delivery: {
        name: name.trim(),
        phone: phone.replace(/\D/g, ""),
        address: address.trim(),
        landmark: landmark.trim(),
        city: city.trim() || "Bengaluru",
        pincode: pincode.trim(),
        notes: notes.trim(),
      },
      payment:
        method === "cod"
          ? { method: "cod" as const }
          : {
              method: "card" as const,
              card: {
                number: cardNumber.replace(/[\s-]/g, ""),
                expiry: expiry.trim(),
                cvv: cvv.trim(),
                name: cardName.trim(),
              },
            },
    };

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as OrderResponse | null;

      if (res.status === 201 && data?.orderId) {
        trackEvent("order_completed", {
          orderId: data.orderId,
          orderCode: data.orderCode,
          total: data.total ?? total,
          paymentMethod: method,
          restaurantId: cart.restaurantId,
          restaurantName: cart.restaurantName,
          itemCount: cart.count,
        });
        cart.clearCart();
        toast("Order placed! Your food is on its way.", "success");
        router.push(`/orders/${data.orderId}?placed=1`);
        router.refresh();
        return;
      }

      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent("/checkout")}`);
        return;
      }

      const message =
        data?.error ?? "We couldn't place your order right now. Please try again in a moment.";

      if (res.status === 402) {
        // Payment declined: keep every field and the cart so the user can retry.
        setPaymentFailed(true);
        setSubmitError(message);
        setSubmitting(false);
        errorBannerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      if (
        res.status === 409 &&
        (data?.code === "ITEMS_UNAVAILABLE" || data?.code === "RESTAURANT_UNAVAILABLE") &&
        cart.restaurantId !== null
      ) {
        setNeedsCartFix(true);
        void cart.syncWithServer({
          restaurantId: cart.restaurantId,
          items: cart.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
        });
      }

      // Map server-side validation messages onto the matching field when possible.
      const lower = message.toLowerCase();
      if (res.status === 400) {
        if (lower.includes("phone")) setErrors((p) => ({ ...p, "delivery-phone": message }));
        else if (lower.includes("pincode")) setErrors((p) => ({ ...p, "delivery-pincode": message }));
        else if (lower.includes("address")) setErrors((p) => ({ ...p, "delivery-address": message }));
        else if (lower.includes("recipient") || lower.includes("name")) {
          setErrors((p) => ({ ...p, "delivery-name": message }));
        } else if (lower.includes("card number")) setErrors((p) => ({ ...p, "card-number": message }));
        else if (lower.includes("expiry") || lower.includes("expired")) {
          setErrors((p) => ({ ...p, "card-expiry": message }));
        } else if (lower.includes("cvv")) setErrors((p) => ({ ...p, "card-cvv": message }));
      }

      setSubmitError(message);
      setSubmitting(false);
      errorBannerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch {
      setSubmitError(
        "We couldn't reach BiteBoard to place your order. Check your connection and try again — your cart is safe."
      );
      setSubmitting(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="container-page py-10">
        <div className="h-8 w-56 animate-pulse rounded-full bg-cream-dark" />
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="h-[480px] animate-pulse rounded-3xl bg-white lg:col-span-8" />
          <div className="h-96 animate-pulse rounded-3xl bg-white lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (!hasItems) {
    return (
      <div className="container-page py-12 sm:py-16">
        <div className="card mx-auto flex max-w-xl flex-col items-center px-6 py-14 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-flame-soft text-flame">
            <CardIcon size={34} />
          </span>
          <h1 className="mt-5 font-display text-3xl font-black tracking-tight text-ink">
            Nothing to check out yet
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
            Your cart is empty. Add a few dishes from one of Bengaluru&apos;s best-reviewed
            restaurants and come back to place your order.
          </p>
          <Link
            href="/#discover"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-flame px-6 text-sm font-bold text-white transition-colors hover:bg-flame-dark"
          >
            Browse restaurants
            <ArrowRightIcon size={17} />
          </Link>
        </div>
      </div>
    );
  }

  const cartBlocked = !cart.restaurantAvailable || unavailableItems.length > 0;
  const submitLabel = submitting
    ? "Placing your order…"
    : paymentFailed
      ? `Retry payment · ${formatINR(total)}`
      : `Place order · ${formatINR(total)}`;

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href="/cart"
        className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft transition-colors hover:text-flame"
      >
        <ArrowLeftIcon size={16} />
        Back to cart
      </Link>

      <div className="mt-4">
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
          Almost there
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Delivering from <span className="font-bold text-ink">{cart.restaurantName}</span> ·{" "}
          {cart.count} {cart.count === 1 ? "item" : "items"}
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-8 grid items-start gap-6 lg:grid-cols-12">
        {/* Left: details + payment */}
        <div className="space-y-6 lg:col-span-8">
          {/* Delivery details */}
          <section className="card p-5 sm:p-7" aria-labelledby="delivery-heading">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-flame-soft font-display text-lg font-black text-flame">
                1
              </span>
              <div>
                <h2 id="delivery-heading" className="font-display text-2xl font-black tracking-tight text-ink">
                  Delivery details
                </h2>
                <p className="text-xs text-muted">Where should we bring your order?</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field id="delivery-name" label="Full name" error={errors["delivery-name"]}>
                <input
                  id="delivery-name"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearError("delivery-name");
                  }}
                  maxLength={60}
                  placeholder="Who is receiving the order?"
                  aria-invalid={Boolean(errors["delivery-name"])}
                  aria-describedby={errors["delivery-name"] ? "delivery-name-error" : undefined}
                  className={inputClass(errors["delivery-name"])}
                />
              </Field>

              <Field
                id="delivery-phone"
                label="Mobile number"
                error={errors["delivery-phone"]}
                hint="We'll share it with the delivery partner only."
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                    +91
                  </span>
                  <input
                    id="delivery-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                      clearError("delivery-phone");
                    }}
                    maxLength={10}
                    placeholder="98765 43210"
                    aria-invalid={Boolean(errors["delivery-phone"])}
                    aria-describedby={
                      errors["delivery-phone"] ? "delivery-phone-error" : "delivery-phone-hint"
                    }
                    className={cn(inputClass(errors["delivery-phone"]), "pl-12")}
                  />
                </div>
              </Field>

              <Field
                id="delivery-address"
                label="Delivery address"
                error={errors["delivery-address"]}
                className="sm:col-span-2"
              >
                <textarea
                  id="delivery-address"
                  name="address"
                  autoComplete="street-address"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    clearError("delivery-address");
                  }}
                  rows={3}
                  maxLength={300}
                  placeholder="Flat / house number, building, street, area"
                  aria-invalid={Boolean(errors["delivery-address"])}
                  aria-describedby={errors["delivery-address"] ? "delivery-address-error" : undefined}
                  className={cn(inputClass(errors["delivery-address"]), "resize-y leading-relaxed")}
                />
              </Field>

              <Field id="delivery-landmark" label="Landmark" optional error={errors["delivery-landmark"]}>
                <input
                  id="delivery-landmark"
                  name="landmark"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  maxLength={100}
                  placeholder="e.g. Opposite the metro station"
                  className="field"
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field id="delivery-city" label="City" error={errors["delivery-city"]}>
                  <input
                    id="delivery-city"
                    name="city"
                    autoComplete="address-level2"
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      clearError("delivery-city");
                    }}
                    maxLength={40}
                    aria-invalid={Boolean(errors["delivery-city"])}
                    className={inputClass(errors["delivery-city"])}
                  />
                </Field>
                <Field id="delivery-pincode" label="Pincode" error={errors["delivery-pincode"]}>
                  <input
                    id="delivery-pincode"
                    name="pincode"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    value={pincode}
                    onChange={(e) => {
                      setPincode(e.target.value.replace(/\D/g, "").slice(0, 6));
                      clearError("delivery-pincode");
                    }}
                    maxLength={6}
                    placeholder="560001"
                    aria-invalid={Boolean(errors["delivery-pincode"])}
                    aria-describedby={errors["delivery-pincode"] ? "delivery-pincode-error" : undefined}
                    className={inputClass(errors["delivery-pincode"])}
                  />
                </Field>
              </div>

              <Field
                id="delivery-notes"
                label="Delivery instructions"
                optional
                className="sm:col-span-2"
              >
                <input
                  id="delivery-notes"
                  name="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={200}
                  placeholder="Ring the bell twice, leave at the door…"
                  className="field"
                />
              </Field>
            </div>
          </section>

          {/* Payment */}
          <section className="card p-5 sm:p-7" aria-labelledby="payment-heading">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-flame-soft font-display text-lg font-black text-flame">
                2
              </span>
              <div>
                <h2 id="payment-heading" className="font-display text-2xl font-black tracking-tight text-ink">
                  Payment method
                </h2>
                <p className="text-xs text-muted">Choose how you&apos;d like to pay.</p>
              </div>
            </div>

            <div role="radiogroup" aria-label="Payment method" className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                role="radio"
                aria-checked={method === "cod"}
                onClick={() => chooseMethod("cod")}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors",
                  method === "cod"
                    ? "border-flame bg-flame-soft/60"
                    : "border-line bg-white hover:border-flame/40"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    method === "cod" ? "border-flame" : "border-line-dark"
                  )}
                >
                  {method === "cod" && <span className="h-2.5 w-2.5 rounded-full bg-flame" />}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-bold text-ink">
                    <BanknoteIcon size={18} className="text-flame" />
                    Pay on Delivery
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    Pay by cash or UPI when your order arrives. No advance payment needed.
                  </span>
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={method === "card"}
                onClick={() => chooseMethod("card")}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors",
                  method === "card"
                    ? "border-flame bg-flame-soft/60"
                    : "border-line bg-white hover:border-flame/40"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    method === "card" ? "border-flame" : "border-line-dark"
                  )}
                >
                  {method === "card" && <span className="h-2.5 w-2.5 rounded-full bg-flame" />}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-bold text-ink">
                    <CardIcon size={18} className="text-flame" />
                    Credit / Debit card
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    Visa, Mastercard or RuPay. Card payments are simulated in this demo.
                  </span>
                </span>
              </button>
            </div>

            {method === "card" && (
              <div className="animate-fade-in mt-5 rounded-2xl border border-line bg-cream/60 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-ink">Card details</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fillTestCard("4242")}
                      className="rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-bold text-ink-soft transition-colors hover:border-basil hover:text-basil"
                    >
                      Fill success test card
                    </button>
                    <button
                      type="button"
                      onClick={() => fillTestCard("2")}
                      className="rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-bold text-ink-soft transition-colors hover:border-danger hover:text-danger"
                    >
                      Fill declined test card
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field
                    id="card-number"
                    label="Card number"
                    error={errors["card-number"]}
                    className="sm:col-span-2"
                  >
                    <input
                      id="card-number"
                      name="cardNumber"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      value={cardNumber}
                      onChange={(e) => {
                        setCardNumber(
                          e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 19)
                            .replace(/(\d{4})(?=\d)/g, "$1 ")
                        );
                        clearError("card-number");
                        setPaymentFailed(false);
                      }}
                      placeholder="1234 5678 9012 3456"
                      aria-invalid={Boolean(errors["card-number"])}
                      aria-describedby={errors["card-number"] ? "card-number-error" : undefined}
                      className={cn(inputClass(errors["card-number"]), "tabular-nums tracking-wide")}
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-4">
                    <Field id="card-expiry" label="Expiry (MM/YY)" error={errors["card-expiry"]}>
                      <input
                        id="card-expiry"
                        name="expiry"
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        value={expiry}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                          clearError("card-expiry");
                          setPaymentFailed(false);
                        }}
                        placeholder="MM/YY"
                        aria-invalid={Boolean(errors["card-expiry"])}
                        aria-describedby={errors["card-expiry"] ? "card-expiry-error" : undefined}
                        className={cn(inputClass(errors["card-expiry"]), "tabular-nums")}
                      />
                    </Field>
                    <Field id="card-cvv" label="CVV" error={errors["card-cvv"]}>
                      <input
                        id="card-cvv"
                        name="cvv"
                        type="password"
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        value={cvv}
                        onChange={(e) => {
                          setCvv(e.target.value.replace(/\D/g, "").slice(0, 4));
                          clearError("card-cvv");
                          setPaymentFailed(false);
                        }}
                        placeholder="123"
                        aria-invalid={Boolean(errors["card-cvv"])}
                        aria-describedby={errors["card-cvv"] ? "card-cvv-error" : undefined}
                        className={cn(inputClass(errors["card-cvv"]), "tabular-nums")}
                      />
                    </Field>
                  </div>

                  <Field id="card-name" label="Name on card" optional>
                    <input
                      id="card-name"
                      name="cardName"
                      autoComplete="cc-name"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      maxLength={60}
                      placeholder="As printed on the card"
                      className="field"
                    />
                  </Field>
                </div>

                <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
                  <ShieldCheckIcon size={14} className="mt-0.5 shrink-0 text-basil" />
                  Demo checkout — no real payment is taken and card details aren&apos;t stored. Use
                  card <span className="font-semibold text-ink-soft">4242 4242 4242 4242</span> for
                  success, or <span className="font-semibold text-ink-soft">4000 0000 0000 0002</span>{" "}
                  to simulate a declined payment.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Right: summary + submit */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
          <section className="card p-5 sm:p-6" aria-labelledby="summary-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="summary-heading" className="font-display text-2xl font-black tracking-tight text-ink">
                Order summary
              </h2>
              {syncing ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted" role="status">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-line-dark border-t-flame" />
                  Updating
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-basil">
                  <ShieldCheckIcon size={13} />
                  Prices verified
                </span>
              )}
            </div>

            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <ClockIcon size={13} />
              Fresh from {cart.restaurantName} · usually delivered in 30–40 min
            </p>

            <ul className="mt-4 max-h-64 space-y-2.5 overflow-y-auto border-y border-dashed border-line py-4 text-sm">
              {cart.items.map((item) => (
                <li key={item.itemId} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 flex-1 leading-snug text-ink-soft">
                    <span className="font-bold text-ink">{item.quantity}×</span> {item.name}
                    {item.availability !== "available" && (
                      <span className="ml-1.5 rounded-full bg-danger-soft px-1.5 py-0.5 text-[10px] font-bold text-danger">
                        unavailable
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {formatINR(round2(item.price * item.quantity))}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-soft">Item total</dt>
                <dd className="font-semibold tabular-nums text-ink">{formatINR(cart.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-1.5 text-ink-soft">
                  <BikeIcon size={15} className="text-muted" />
                  Delivery fee
                </dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {cart.deliveryFee === 0 ? (
                    <span className="font-bold text-basil">FREE</span>
                  ) : (
                    formatINR(cart.deliveryFee)
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-soft">
                  GST <span className="text-xs text-muted">(5%)</span>
                </dt>
                <dd className="font-semibold tabular-nums text-ink">{formatINR(tax)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-dashed border-line pt-3">
                <dt className="font-display text-lg font-black text-ink">To pay</dt>
                <dd className="font-display text-2xl font-black tabular-nums text-ink">
                  {formatINR(total)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Error / payment failure feedback */}
          {submitError && (
            <div
              ref={errorBannerRef}
              role="alert"
              className={cn(
                "rounded-2xl border px-4 py-4 text-sm",
                paymentFailed
                  ? "border-danger/30 bg-danger-soft text-danger"
                  : "border-[#f0d190] bg-[#fff8e6] text-[#7a4d00]"
              )}
            >
              <p className="flex items-start gap-2.5 font-semibold leading-relaxed">
                <AlertIcon size={19} className="mt-0.5 shrink-0" />
                <span>
                  {paymentFailed && <span className="block font-bold">Payment failed</span>}
                  {submitError}
                </span>
              </p>

              {paymentFailed && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentFailed(false);
                      setSubmitError(null);
                      document.getElementById("card-number")?.focus();
                    }}
                    className="inline-flex h-9 items-center rounded-full bg-danger px-4 text-xs font-bold text-white transition-colors hover:bg-[#a82525]"
                  >
                    Try again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      chooseMethod("cod");
                      toast("Switched to Pay on Delivery.", "info");
                    }}
                    className="inline-flex h-9 items-center rounded-full border border-danger/30 bg-white px-4 text-xs font-bold text-danger transition-colors hover:bg-danger hover:text-white"
                  >
                    Switch to Pay on Delivery
                  </button>
                </div>
              )}

              {needsCartFix && (
                <Link
                  href="/cart"
                  className="mt-3 inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-bold text-white transition-colors hover:bg-flame"
                >
                  Review cart
                </Link>
              )}
            </div>
          )}

          {cartBlocked && !needsCartFix && !submitError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#f0d190] bg-[#fff8e6] px-4 py-3.5 text-sm leading-relaxed text-[#7a4d00]"
            >
              <p className="flex items-start gap-2.5 font-semibold">
                <AlertIcon size={18} className="mt-0.5 shrink-0" />
                <span>
                  {!cart.restaurantAvailable
                    ? `${cart.restaurantName} is currently closed and not accepting orders.`
                    : `${unavailableItems.map((i) => i.name).join(", ")} ${unavailableItems.length === 1 ? "is" : "are"} out of stock.`}
                </span>
              </p>
              <Link
                href="/cart"
                className="mt-2.5 inline-flex h-9 items-center rounded-full bg-[#7a4d00] px-4 text-xs font-bold text-white transition-colors hover:bg-ink"
              >
                Update cart
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || cartBlocked}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-flame px-6 text-[15px] font-bold text-white shadow-[var(--shadow-float)] transition-colors hover:bg-flame-dark disabled:cursor-not-allowed disabled:bg-cream-dark disabled:text-muted disabled:shadow-none"
          >
            {submitting && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            )}
            {submitLabel}
          </button>

          <p className="px-2 text-center text-[11px] leading-relaxed text-muted">
            By placing this order you agree to BiteBoard&apos;s demo terms. Totals are
            recalculated on the server from live menu prices at the moment you order.
          </p>
        </aside>
      </form>
    </div>
  );
}
