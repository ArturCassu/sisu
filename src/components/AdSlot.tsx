"use client";

import { useEffect, useMemo, useRef } from "react";

export type AdSlotProps = {
  /**
   * AdSense ad slot id (e.g. "1234567890").
   * You create this in Google AdSense under Ads.
   */
  slot: string;
  /**
   * Optional ad format. Common values: "auto", "rectangle", etc.
   * If omitted, AdSense will infer based on style + responsive setting.
   */
  format?: string;
  /**
   * If true, enables responsive behavior.
   */
  responsive?: boolean;
  /**
   * Optional layout key (usually for in-feed / in-article ads).
   */
  layoutKey?: string;
  /**
   * Optional inline styles for the <ins> container.
   */
  style?: React.CSSProperties;
  /**
   * Extra className for spacing.
   */
  className?: string;
};

function canRenderAdsense(): boolean {
  // Client-side only.
  if (typeof window === "undefined") return false;

  // If a publisher id isn't configured, don't attempt.
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  if (!client) return false;

  // Avoid loading/pushing ads in local/dev by default.
  if (process.env.NODE_ENV !== "production") return false;

  return true;
}

function isDev(): boolean {
  return process.env.NODE_ENV !== "production";
}

export default function AdSlot({
  slot,
  format = "auto",
  responsive = true,
  layoutKey,
  style,
  className,
}: AdSlotProps) {
  const insRef = useRef<HTMLModElement | null>(null);

  const shouldRenderAdsense = canRenderAdsense();
  const shouldRenderDevPlaceholder = isDev();

  const insStyle = useMemo<React.CSSProperties>(() => {
    return {
      display: "block",
      textAlign: "center",
      ...style,
    };
  }, [style]);

  useEffect(() => {
  if (!shouldRenderAdsense) return;

    // Prevent pushing twice for the same element (can happen on re-renders).
    const ins = insRef.current;
    if (!ins) return;
    if (ins.dataset.adsbygoogleStatus) return;

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).adsbygoogle = (window as any).adsbygoogle || [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).adsbygoogle.push({});
    } catch {
      // ignore: ad blockers / script not loaded yet
    }
  }, [shouldRenderAdsense, slot, format, responsive, layoutKey]);

  if (!shouldRenderAdsense) {
    if (!shouldRenderDevPlaceholder) return null;

    return (
      <div className={className}>
        <div
          style={{
            display: "grid",
            placeItems: "center",
            minHeight: 90,
            border: "1px dashed rgb(161 161 170)",
            borderRadius: 12,
            background: "rgb(250 250 250)",
            color: "rgb(82 82 91)",
            fontSize: 12,
            ...style,
          }}
        >
          Ad placeholder (dev)
          <span style={{ marginLeft: 8, opacity: 0.7 }}>
            slot: {slot || "(missing NEXT_PUBLIC_ADSENSE_TOP_SLOT)"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={insStyle}
        data-ad-client={process.env.NEXT_PUBLIC_ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? "true" : "false"}
        {...(layoutKey ? { "data-ad-layout-key": layoutKey } : {})}
      />
    </div>
  );
}
