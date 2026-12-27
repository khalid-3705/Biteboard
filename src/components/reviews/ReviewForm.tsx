"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { trackEvent } from "@/lib/analytics";
import { formatBytes, compressImageFile, MAX_REVIEW_IMAGES } from "@/lib/image-client";
import { cn } from "@/lib/format";
import {
  AlertIcon,
  ImageIcon,
  StarIcon,
  UploadIcon,
  XIcon,
} from "../Icons";
import { useToast } from "../ToastProvider";

const RATING_LABELS = ["", "Terrible", "Poor", "Okay", "Good", "Excellent"] as const;
const MAX_TEXT = 1000;
const MIN_TEXT = 10;
const ACCEPTED = "image/jpeg,image/png,image/webp";

type NewImage = { localId: number; dataUrl: string; bytes: number; name: string };

export function ReviewForm({
  mode,
  orderId,
  reviewId,
  restaurantId,
  restaurantName,
  orderCode,
  initialRating = 0,
  initialText = "",
  initialImages = [],
  redirectTo,
  cancelHref,
  loginHref,
}: {
  mode: "create" | "edit";
  orderId: number;
  reviewId?: number;
  restaurantId: number;
  restaurantName: string;
  orderCode: string;
  initialRating?: number;
  initialText?: string;
  initialImages?: Array<{ imageId: number }>;
  redirectTo: string;
  cancelHref: string;
  loginHref: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rating, setRating] = useState(initialRating);
  const [hoverRating, setHoverRating] = useState(0);
  const [text, setText] = useState(initialText);
  const [keptImages, setKeptImages] = useState<Array<{ imageId: number }>>(initialImages);
  const [removedImageIds, setRemovedImageIds] = useState<number[]>([]);
  const [newImages, setNewImages] = useState<NewImage[]>([]);
  const [processing, setProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);

  const totalImages = keptImages.length + newImages.length;
  const slotsLeft = MAX_REVIEW_IMAGES - totalImages;
  const trimmedLength = text.trim().length;
  const shownRating = hoverRating || rating;

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const room = MAX_REVIEW_IMAGES - keptImages.length - newImages.length;
    if (room <= 0) {
      toast(`You can attach up to ${MAX_REVIEW_IMAGES} photos.`, "error");
      return;
    }
    const accepted = files.slice(0, room);
    if (files.length > room) {
      toast(`Only ${room} more photo${room === 1 ? "" : "s"} can be added.`, "info");
    }

    setProcessing(true);
    setError(null);
    const added: NewImage[] = [];
    for (const file of accepted) {
      try {
        const { dataUrl, bytes } = await compressImageFile(file);
        added.push({
          localId: Date.now() + Math.floor(Math.random() * 1_000_000),
          dataUrl,
          bytes,
          name: file.name,
        });
      } catch (err) {
        toast(err instanceof Error ? err.message : "Couldn't process that image.", "error");
      }
    }
    if (added.length > 0) {
      setNewImages((prev) => [...prev, ...added].slice(0, MAX_REVIEW_IMAGES - keptImages.length));
    }
    setProcessing(false);
  }

  function removeKept(imageId: number) {
    setKeptImages((prev) => prev.filter((img) => img.imageId !== imageId));
    setRemovedImageIds((prev) => [...prev, imageId]);
  }

  function removeNew(localId: number) {
    setNewImages((prev) => prev.filter((img) => img.localId !== localId));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || processing) return;

    setAlreadyReviewed(false);
    if (rating < 1 || rating > 5) {
      setError("Pick a star rating from 1 to 5 before submitting.");
      return;
    }
    if (trimmedLength < MIN_TEXT) {
      setError(`Tell us a little more — reviews need at least ${MIN_TEXT} characters.`);
      return;
    }
    if (trimmedLength > MAX_TEXT) {
      setError(`Reviews can be up to ${MAX_TEXT} characters.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    const reviewText = text.trim();
    const imagePayload = newImages.map((img) => img.dataUrl);

    try {
      let res: Response;
      if (mode === "create") {
        res = await fetch("/api/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, rating, reviewText, images: imagePayload }),
        });
      } else {
        res = await fetch(`/api/reviews/${reviewId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating,
            reviewText,
            addImages: imagePayload,
            removeImageIds: removedImageIds,
          }),
        });
      }

      const data = (await res.json().catch(() => null)) as
        | { error?: string; code?: string; reviewId?: number; restaurantSlug?: string }
        | null;

      if (!res.ok) {
        // Keep every keystroke, star and photo so nothing is lost on failure.
        if (res.status === 401) {
          router.push(loginHref);
          return;
        }
        if (res.status === 409 && data?.code === "ALREADY_REVIEWED") {
          setAlreadyReviewed(true);
        }
        setError(data?.error ?? "We couldn't save your review right now. Your text is safe — please try again.");
        setSubmitting(false);
        return;
      }

      const finalReviewId = data?.reviewId ?? reviewId;
      trackEvent("review_submitted", {
        reviewId: finalReviewId,
        orderId,
        restaurantId,
        restaurantName,
        rating,
        hasImages: totalImages > 0,
        imageCount: totalImages,
        edited: mode === "edit",
      });
      toast(
        mode === "create"
          ? "Thanks! Your review is live and the rating has been updated."
          : "Your review has been updated.",
        "success"
      );
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("We couldn't reach BiteBoard. Check your connection — your review is still here — and try again.");
      setSubmitting(false);
    }
  }

  const busy = submitting || processing;

  return (
    <form onSubmit={handleSubmit} noValidate className="card p-5 sm:p-7">
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger"
        >
          <AlertIcon size={18} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-relaxed">{error}</p>
            {alreadyReviewed && (
              <button
                type="button"
                onClick={() => router.refresh()}
                className="mt-2 inline-flex h-9 items-center rounded-full bg-white px-4 text-xs font-bold text-danger shadow-sm transition-colors hover:bg-danger hover:text-white"
              >
                Open my existing review
              </button>
            )}
          </div>
        </div>
      )}

      {/* Rating */}
      <fieldset>
        <legend className="label text-sm text-ink">
          Your rating <span className="font-normal text-muted">(required)</span>
        </legend>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <div
            role="radiogroup"
            aria-label="Star rating"
            className="flex items-center gap-1"
            onMouseLeave={() => setHoverRating(0)}
          >
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={rating === star}
                aria-label={`${star} star${star === 1 ? "" : "s"} — ${RATING_LABELS[star]}`}
                onClick={() => {
                  setRating(star);
                  setError(null);
                }}
                onMouseEnter={() => setHoverRating(star)}
                onFocus={() => setHoverRating(star)}
                onBlur={() => setHoverRating(0)}
                className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame"
              >
                <StarIcon
                  size={34}
                  className={cn(
                    "transition-colors",
                    star <= shownRating ? "text-gold" : "text-line-dark"
                  )}
                />
              </button>
            ))}
          </div>
          <span className="min-w-[92px] text-sm font-bold text-ink-soft" aria-live="polite">
            {shownRating > 0 ? (
              <>
                {shownRating}/5 · {RATING_LABELS[shownRating]}
              </>
            ) : (
              <span className="font-medium text-muted">Tap to rate</span>
            )}
          </span>
        </div>
      </fieldset>

      {/* Written review */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="review-text" className="label mb-0 text-sm text-ink">
            Your review <span className="font-normal text-muted">(required)</span>
          </label>
          <span
            className={cn(
              "text-xs tabular-nums",
              text.length > MAX_TEXT ? "font-semibold text-danger" : "text-muted"
            )}
          >
            {text.length}/{MAX_TEXT}
          </span>
        </div>
        <textarea
          id="review-text"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
          rows={6}
          maxLength={MAX_TEXT}
          placeholder={`What did you order from ${restaurantName}? How was the food, packaging and delivery?`}
          aria-describedby="review-text-help"
          className="field mt-2 min-h-[150px] resize-y leading-relaxed"
        />
        <p id="review-text-help" className="mt-1.5 text-xs text-muted">
          Be specific and honest — it helps the next hungry person decide. Minimum {MIN_TEXT}{" "}
          characters.
        </p>
      </div>

      {/* Photos */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold text-ink">
            Add photos <span className="font-normal text-muted">(optional)</span>
          </p>
          <span className="text-xs text-muted">
            {totalImages}/{MAX_REVIEW_IMAGES} attached
          </span>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-3 sm:max-w-md">
          {keptImages.map((img) => (
            <div
              key={`kept-${img.imageId}`}
              className="group relative aspect-square overflow-hidden rounded-2xl border border-line bg-cream-dark"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/images/${img.imageId}`}
                alt="Photo attached to your review"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeKept(img.imageId)}
                aria-label="Remove this photo"
                className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition-colors hover:bg-danger hover:text-white"
              >
                <XIcon size={15} />
              </button>
            </div>
          ))}

          {newImages.map((img) => (
            <div
              key={img.localId}
              className="group relative aspect-square overflow-hidden rounded-2xl border border-line bg-cream-dark"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.dataUrl}
                alt={`New photo: ${img.name}`}
                className="h-full w-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-[10px] font-semibold text-white">
                {formatBytes(img.bytes)}
              </span>
              <button
                type="button"
                onClick={() => removeNew(img.localId)}
                aria-label="Remove this photo"
                className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition-colors hover:bg-danger hover:text-white"
              >
                <XIcon size={15} />
              </button>
            </div>
          ))}

          {slotsLeft > 0 && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processing}
              className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-line-dark bg-cream/60 text-muted transition-colors hover:border-flame hover:text-flame disabled:opacity-60"
            >
              {processing ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-flame border-t-transparent" />
                  <span className="text-xs font-semibold">Processing…</span>
                </>
              ) : (
                <>
                  <UploadIcon size={22} />
                  <span className="text-xs font-semibold">Add photo</span>
                </>
              )}
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED}
          multiple
          className="sr-only"
          onChange={handleFiles}
          aria-label="Attach photos to your review"
        />
        <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
          <ImageIcon size={14} className="mt-0.5 shrink-0" />
          JPG, PNG or WebP up to {MAX_REVIEW_IMAGES} photos. Images are resized on your device
          before upload.
        </p>
      </div>

      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-dashed border-line pt-6 sm:flex-row sm:items-center sm:justify-end">
        <Link
          href={cancelHref}
          className="inline-flex h-12 items-center justify-center rounded-full border border-line px-6 text-sm font-semibold text-ink-soft transition-colors hover:border-ink/30"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-flame px-7 text-sm font-bold text-white shadow-[var(--shadow-float)] transition-colors hover:bg-flame-dark disabled:opacity-70"
        >
          {submitting
            ? mode === "create"
              ? "Publishing…"
              : "Saving…"
            : processing
              ? "Processing photos…"
              : mode === "create"
                ? "Publish review"
                : "Save changes"}
        </button>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted sm:text-right">
        Reviewing order {orderCode} from {restaurantName}. One review per delivered order.
      </p>
    </form>
  );
}
