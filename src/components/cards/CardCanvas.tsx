import * as React from "react";

export type CardTemplate = "espresso" | "forest" | "marigold" | "cream";
export type CardFormat = "x-16-9" | "carousel-4-5";

export interface CardCanvasProps {
  format: CardFormat;
  template: CardTemplate;
  kicker?: string;
  headline: string;
  body?: string;
  footnote?: string;
  authorLabel?: string;
  imageUrl?: string | null;
  slideIndex?: number;
  slideTotal?: number;
}

const PALETTES: Record<
  CardTemplate,
  {
    background: string;
    headlineColor: string;
    bodyColor: string;
    border: string;
    surface: string;
    pillBg: string;
    pillFg: string;
    starColor: string;
    footerFg: string;
    shadow: string;
  }
> = {
  espresso: {
    background: "#5b2414",
    headlineColor: "#ffc83d",
    bodyColor: "#fff7e8",
    border: "#2b140b",
    surface: "#ffffff",
    pillBg: "#c8f135",
    pillFg: "#2b140b",
    starColor: "#ff3b7f",
    footerFg: "#ffe4b8",
    shadow: "8px 8px 0 #2b140b",
  },
  forest: {
    background: "#0b6b3a",
    headlineColor: "#c8f135",
    bodyColor: "#fff7e8",
    border: "#063b20",
    surface: "#ffffff",
    pillBg: "#ffc83d",
    pillFg: "#2b140b",
    starColor: "#ffc83d",
    footerFg: "#d9f9e5",
    shadow: "8px 8px 0 #063b20",
  },
  marigold: {
    background: "#ffc83d",
    headlineColor: "#2b140b",
    bodyColor: "#4f2515",
    border: "#2b140b",
    surface: "#ffffff",
    pillBg: "#ff3b7f",
    pillFg: "#ffffff",
    starColor: "#0b6b3a",
    footerFg: "#2b140b",
    shadow: "8px 8px 0 #2b140b",
  },
  cream: {
    background: "#fff7e8",
    headlineColor: "#2b140b",
    bodyColor: "#5b2414",
    border: "#2b140b",
    surface: "#ffffff",
    pillBg: "#0b6b3a",
    pillFg: "#fff7e8",
    starColor: "#ff3b7f",
    footerFg: "#5b2414",
    shadow: "8px 8px 0 #2b140b",
  },
};

function PosterStar({ color, size }: { color: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M32 2C34 20 44 30 62 32C44 34 34 44 32 62C30 44 20 34 2 32C20 30 30 20 32 2Z"
        fill={color}
      />
    </svg>
  );
}

export const CardCanvas = React.forwardRef<HTMLDivElement, CardCanvasProps>(
  (
    {
      format,
      template,
      kicker,
      headline,
      body,
      footnote,
      authorLabel,
      imageUrl,
      slideIndex,
      slideTotal,
    },
    ref
  ) => {
    const p = PALETTES[template];
    const isWide = format === "x-16-9";
    const width = isWide ? 1200 : 1080;
    const height = isWide ? 675 : 1350;

    const slideLabel =
      typeof slideIndex === "number" && typeof slideTotal === "number"
        ? `${String(slideIndex + 1).padStart(2, "0")} / ${String(slideTotal).padStart(2, "0")}`
        : null;

    const headlineFontSize = isWide
      ? imageUrl
        ? headline.length > 70
          ? "40px"
          : headline.length > 48
            ? "48px"
            : "56px"
        : headline.length > 75
          ? "58px"
          : "74px"
      : imageUrl
        ? headline.length > 50
          ? "56px"
          : "68px"
        : headline.length > 55
          ? "82px"
          : "104px";

    return (
      <div
        ref={ref}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          backgroundColor: p.background,
          color: p.headlineColor,
          border: `4px solid ${p.border}`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: isWide ? "52px 60px" : "76px 72px",
          boxSizing: "border-box",
          fontFamily: "var(--font-sans), ui-sans-serif, system-ui, sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: isWide ? "20px" : "28px",
            borderBottom: `2px solid ${p.border}33`,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "12px",
              backgroundColor: p.pillBg,
              color: p.pillFg,
              border: `3px solid ${p.border}`,
              borderRadius: "9999px",
              padding: isWide ? "8px 20px" : "10px 26px",
              boxShadow: `3px 3px 0 ${p.border}`,
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
                fontSize: isWide ? "15px" : "19px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {kicker || "Dispatched"}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <PosterStar color={p.starColor} size={isWide ? 34 : 44} />
            <span
              style={{
                fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
                fontSize: isWide ? "18px" : "22px",
                fontWeight: 700,
                color: p.footerFg,
              }}
            >
              {slideLabel || authorLabel?.trim() || "DISPATCHED"}
            </span>
          </div>
        </div>

        {/* Center content */}
        {isWide ? (
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "44px",
              flex: 1,
              paddingTop: "28px",
              paddingBottom: "24px",
            }}
          >
            <div
              style={{
                flex: imageUrl ? "1.05" : "1",
                display: "flex",
                flexDirection: "column",
                gap: "20px",
                minWidth: 0,
              }}
            >
              <h2
                style={{
                  fontFamily: "var(--font-anton), Impact, sans-serif",
                  fontSize: headlineFontSize,
                  lineHeight: 0.98,
                  fontWeight: 400,
                  textTransform: "uppercase",
                  margin: 0,
                  letterSpacing: "0.01em",
                  color: p.headlineColor,
                }}
              >
                {headline}
              </h2>
              {body && (
                <p
                  style={{
                    fontSize: imageUrl ? "22px" : "27px",
                    lineHeight: 1.42,
                    fontWeight: 600,
                    color: p.bodyColor,
                    margin: 0,
                    maxWidth: imageUrl ? "100%" : "900px",
                    display: "-webkit-box",
                    WebkitLineClamp: 4,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }}
                >
                  {body}
                </p>
              )}
            </div>

            {imageUrl && (
              <div
                style={{
                  flex: "0.95",
                  borderRadius: "20px",
                  border: `4px solid ${p.border}`,
                  backgroundColor: p.surface,
                  overflow: "hidden",
                  boxShadow: p.shadow,
                  padding: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Product screenshot"
                  style={{
                    width: "100%",
                    height: "360px",
                    objectFit: "contain",
                    display: "block",
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: "32px",
              flex: 1,
              paddingTop: "32px",
              paddingBottom: "32px",
            }}
          >
            <h2
              style={{
                fontFamily: "var(--font-anton), Impact, sans-serif",
                fontSize: headlineFontSize,
                lineHeight: 0.96,
                fontWeight: 400,
                textTransform: "uppercase",
                margin: 0,
                letterSpacing: "0.01em",
                color: p.headlineColor,
              }}
            >
              {headline}
            </h2>

            {body && (
              <p
                style={{
                  fontSize: imageUrl ? "30px" : "34px",
                  lineHeight: 1.4,
                  fontWeight: 600,
                  color: p.bodyColor,
                  margin: 0,
                  display: "-webkit-box",
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {body}
              </p>
            )}

            {imageUrl && (
              <div
                style={{
                  borderRadius: "24px",
                  border: `4px solid ${p.border}`,
                  backgroundColor: p.surface,
                  overflow: "hidden",
                  boxShadow: p.shadow,
                  padding: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Slide screenshot"
                  style={{
                    width: "100%",
                    height: "500px",
                    objectFit: "contain",
                    display: "block",
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: isWide ? "18px" : "24px",
            borderTop: `2px solid ${p.border}33`,
            fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
            fontSize: isWide ? "16px" : "21px",
            fontWeight: 700,
            color: p.footerFg,
          }}
        >
          <span>{footnote || (isWide ? "BUILT & SHIPPED ✦" : "SWIPE →")}</span>
          <span>{authorLabel?.trim() || "DISPATCHED"}</span>
        </div>
      </div>
    );
  }
);
CardCanvas.displayName = "CardCanvas";
