import * as React from "react";

export type CardTemplate = "editorial" | "obsidian" | "blueprint";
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
    bg: string;
    fg: string;
    muted: string;
    border: string;
    surface: string;
    accent: string;
    grid: boolean;
  }
> = {
  editorial: {
    bg: "#f7f5f0",
    fg: "#141413",
    muted: "#6b6860",
    border: "#ddd8cc",
    surface: "#ffffff",
    accent: "#dc2626",
    grid: false,
  },
  obsidian: {
    bg: "#0c0c0b",
    fg: "#f4f3ee",
    muted: "#9c988e",
    border: "#2a2926",
    surface: "#161614",
    accent: "#ef4444",
    grid: false,
  },
  blueprint: {
    bg: "#f8fafc",
    fg: "#0f172a",
    muted: "#475569",
    border: "#cbd5e1",
    surface: "#ffffff",
    accent: "#dc2626",
    grid: true,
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

    const backgroundImage = p.grid
      ? `linear-gradient(to right, rgba(15,23,42,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.06) 1px, transparent 1px)`
      : undefined;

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
          backgroundColor: p.bg,
          color: p.fg,
          backgroundImage,
          backgroundSize: p.grid ? "48px 48px" : undefined,
          border: `1px solid ${p.border}`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: isWide ? "56px 64px" : "80px 76px",
          boxSizing: "border-box",
          fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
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
            borderBottom: `1px solid ${p.border}`,
            paddingBottom: isWide ? "20px" : "28px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <span
              style={{
                width: "10px",
                height: "10px",
                borderRadius: "9999px",
                backgroundColor: p.accent,
                display: "inline-block",
              }}
            />
            <span
              style={{
                fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
                fontSize: isWide ? "16px" : "20px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: p.muted,
              }}
            >
              {kicker || "Dispatched"}
            </span>
          </div>

          <span
            style={{
              fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
              fontSize: isWide ? "16px" : "20px",
              color: p.muted,
            }}
          >
            {slideLabel || (authorLabel?.trim() || "dispatched")}
          </span>
        </div>

        {/* Center content */}
        {isWide ? (
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "48px",
              flex: 1,
              paddingTop: "32px",
              paddingBottom: "28px",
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
                  fontSize: imageUrl ? "56px" : "74px",
                  lineHeight: 1.04,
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
                    lineHeight: 1.45,
                    color: p.muted,
                    margin: 0,
                    maxWidth: imageUrl ? "100%" : "900px",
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
                  borderRadius: "16px",
                  border: `1px solid ${p.border}`,
                  backgroundColor: p.surface,
                  overflow: "hidden",
                  boxShadow:
                    template === "obsidian"
                      ? "0 24px 48px rgba(0,0,0,0.45)"
                      : "0 20px 44px rgba(20,20,19,0.10)",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    padding: "10px 14px",
                    borderBottom: `1px solid ${p.border}`,
                  }}
                >
                  <span style={{ width: 9, height: 9, borderRadius: "9999px", background: p.border }} />
                  <span style={{ width: 9, height: 9, borderRadius: "9999px", background: p.border }} />
                  <span style={{ width: 9, height: 9, borderRadius: "9999px", background: p.border }} />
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
              gap: "44px",
              flex: 1,
              paddingTop: "48px",
              paddingBottom: "48px",
            }}
          >
            <h2
              style={{
                fontFamily: "var(--font-instrument-serif), Georgia, serif",
                fontSize: imageUrl ? "82px" : "104px",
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
                  lineHeight: 1.45,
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
                  borderRadius: "20px",
                  border: `1px solid ${p.border}`,
                  backgroundColor: p.surface,
                  overflow: "hidden",
                  boxShadow:
                    template === "obsidian"
                      ? "0 28px 56px rgba(0,0,0,0.45)"
                      : "0 22px 48px rgba(20,20,19,0.10)",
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
