import Script from "next/script";

/** Loads GA4 only when NEXT_PUBLIC_GA_ID is configured. */
export function GoogleAnalytics({ id }: { id: string }) {
  const safeId = id.replace(/[^A-Za-z0-9-]/g, "");
  if (!safeId) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${safeId}`}
        strategy="afterInteractive"
      />
      <Script
        id="ga-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${safeId}');`,
        }}
      />
    </>
  );
}
