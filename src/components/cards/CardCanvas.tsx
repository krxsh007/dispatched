import * as React from "react";

export type CardTemplate = "sunburst" | "cobalt" | "editorial" | "midnight";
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
    fg: string;
    muted: string;
    border: string;
    surface: string;
    accent: string;
    shadow: string;
    pillBg: string;
    pillFg: string;
    topBar?: string;
  }
> = {
  sunburst: {
    background: "linear-gradient(135deg, #ff5b36 0%, #ff8a2b 52%, #ffc04d 100%)",
    fg: "#111318",
    muted: "rgba(17, 19, 24, 0.78)",
    border: "rgba(17, 19, 24, 0.16)",
    surface: "#ffffff",
    accent: "#111318",
    shadow: "0 28px 56px rgba(17, 19, 24, 0.22)",
    pillBg: "rgba(17, 19, 24, 0.10)",
    pillFg: "#111318",
  },
  cobalt: {
    background: "linear-gradient(140deg, #1630d6 0%, #3b5bff 58%, #6d8bff 100%)",
    fg: "#ffffff",
    muted: "rgba(255, 255, 255, 0.84)",
    border: "rgba(255, 255, 255, 0.24)",
    surface: "#0f172a",
    accent: "#fbbf24",
    shadow: "0 28px 56px rgba(10, 20, 80, 0.36)",
    pillBg: "rgba(255, 255, 255, 0.16)",
    pillFg: "#ffffff",
  },
  editorial: {
    background: "#faf6ee",
    fg: "#0f172a",
    muted: "#475569",
    border: "#dfd7c8",
    surface: "#ffffff",
    accent: "#f9572b",
    shadow: "0 24px 48px rgba(15, 23, 42, 0.12)",
    pillBg: "rgba(249, 87, 43, 0.12)",
    pillFg: "#c83712",
    topBar: "#f9572b",
  },
  midnight: {
    background:
      "radial-gradient(circle at 85% 15%, rgba(91,123,255,0.34), transparent 45%), radial-gradient(circle at 12% 88%, rgba(255,100,56,0.28), transparent 42%), #0b0e17",
    fg: "#f8fafc",
    muted: "#a9b5cc",
    border: "rgba(148, 163, 184, 0.22)",
    surface: "#141b2d",
    accent: "#ff6438",
    shadow: "0 28px 56px rgba(0, 0, 0, 0.50)",
    pillBg: "rgba(255, 100, 56, 0.18)",
    pillFg: "#ff9b7b",
  },
};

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

    return (
      <div
        ref={ref}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          background: p.background,
          color: p.fg,
          border: `1px solid ${p.border}`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: isWide ? "54px 62px" : "80px 76px",
          boxSizing: "border-box",
          fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {p.topBar && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: isWide ? "10px" : "14px",
              background: p.topBar,
            }}
          />
        )}

        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: `1px solid ${p.border}`,
            paddingBottom: isWide ? "20px" : "28px",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "12px",
              backgroundColor: p.pillBg,
              color: p.pillFg,
              borderRadius: "9999px",
              padding: isWide ? "8px 16px" : "10px 22px",
            }}
          >
            <span
              style={{
                width: isWide ? "9px" : "12px",
                height: isWide ? "9px" : "12px",
                borderRadius: "9999px",
                backgroundColor: p.accent,
                display: "inline-block",
              }}
            />
            <span
              style={{
                fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
                fontSize: isWide ? "14px" : "18px",
                fontWeight: 600,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              {kicker || "Dispatched"}
            </span>
          </div>

          <span
            style={{
              fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
              fontSize: isWide ? "16px" : "21px",
              fontWeight: 500,
              color: p.muted,
            }}
          >
            {slideLabel || authorLabel?.trim() || "dispatched"}
          </span>
        </div>

        {/* Center content */}
        {isWide ? (
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "46px",
              flex: 1,
              paddingTop: "30px",
              paddingBottom: "26px",
            }}
          >
            <div
              style={{
                flex: imageUrl ? "1.05" : "1",
                display: "flex",
                flexDirection: "column",
                gap: "22px",
                minWidth: 0,
              }}
            >
              <h2
                style={{
                  fontFamily: "var(--font-instrument-serif), Georgia, serif",
                  fontSize: imageUrl ? "58px" : "78px",
                  lineHeight: 1.03,
                  fontWeight: 400,
                  margin: 0,
                  letterSpacing: "-0.02em",
                }}
              >
                {headline}
              </h2>
              {body && (
                <p
                  style={{
                    fontSize: imageUrl ? "22px" : "27px",
                    lineHeight: 1.42,
                    color: p.muted,
                    margin: 0,
                    maxWidth: imageUrl ? "100%" : "920px",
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
                  borderRadius: "18px",
                  border: `1px solid ${p.border}`,
                  backgroundColor: p.surface,
                  overflow: "hidden",
                  boxShadow: p.shadow,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    padding: "11px 15px",
                    borderBottom: `1px solid ${p.border}`,
                  }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: "9999px", background: "#ff5f57" }} />
                  <span style={{ width: 10, height: 10, borderRadius: "9999px", background: "#febc2e" }} />
                  <span style={{ width: 10, height: 10, borderRadius: "9999px", background: "#28c840" }} />
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Product screenshot"
                  style={{
                    width: "100%",
                    height: "320px",
                    objectFit: "cover",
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
              gap: "42px",
              flex: 1,
              paddingTop: "48px",
              paddingBottom: "48px",
            }}
          >
            <h2
              style={{
                fontFamily: "var(--font-instrument-serif), Georgia, serif",
                fontSize: imageUrl ? "84px" : "108px",
                lineHeight: 1.02,
                fontWeight: 400,
                margin: 0,
                letterSpacing: "-0.025em",
              }}
            >
              {headline}
            </h2>

            {body && (
              <p
                style={{
                  fontSize: "34px",
                  lineHeight: 1.44,
                  color: p.muted,
                  margin: 0,
                }}
              >
                {body}
              </p>
            )}

            {imageUrl && (
              <div
                style={{
                  borderRadius: "22px",
                  border: `1px solid ${p.border}`,
                  backgroundColor: p.surface,
                  overflow: "hidden",
                  boxShadow: p.shadow,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Slide screenshot"
                  style={{
                    width: "100%",
                    height: "440px",
                    objectFit: "cover",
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
            borderTop: `1px solid ${p.border}`,
            paddingTop: isWide ? "18px" : "26px",
            fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
            fontSize: isWide ? "15px" : "20px",
            fontWeight: 500,
            color: p.muted,
          }}
        >
          <span>{footnote || (isWide ? "Built & shipped" : "Swipe →")}</span>
          <span>{authorLabel?.trim() || "Dispatched"}</span>
        </div>
      </div>
    );
  }
);
CardCanvas.displayName = "CardCanvas";
