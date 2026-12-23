import React, { CSSProperties, ReactNode } from "react";

type IPhoneModel = "14" | "14-pro" | "15" | "15-pro" | "x" | "plain";

export interface IPhoneMockupProps {
  model?: IPhoneModel;
  color?: "black" | "space-black" | "silver" | "titanium" | "natural-titanium" | string;
  scale?: number;
  bezel?: number;
  radius?: number;
  shadow?: boolean | string;
  screenBg?: string;
  showDynamicIsland?: boolean;
  safeArea?: boolean;
  showHomeIndicator?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

const DEVICE_SPECS: Record<
  IPhoneModel,
  {
    w: number;
    h: number;
    radius: number;
    bezel: number;
    topSafe: number;
    bottomSafe: number;
    island?: { w: number; h: number; r: number };
  }
> = {
  x: { w: 375, h: 812, radius: 50, bezel: 12, topSafe: 47, bottomSafe: 34 },
  "14": { w: 390, h: 844, radius: 56, bezel: 12, topSafe: 47, bottomSafe: 34 },
  "14-pro": {
    w: 393,
    h: 852,
    radius: 56,
    bezel: 12,
    topSafe: 59,
    bottomSafe: 34,
    island: { w: 126, h: 37, r: 20 },
  },
  "15": {
    w: 393,
    h: 852,
    radius: 56,
    bezel: 12,
    topSafe: 59,
    bottomSafe: 34,
    island: { w: 126, h: 37, r: 20 },
  },
  "15-pro": {
    w: 393,
    h: 852,
    radius: 56,
    bezel: 11,
    topSafe: 58,
    bottomSafe: 28,
    island: { w: 122, h: 35, r: 20 },
  },
  plain: { w: 390, h: 844, radius: 56, bezel: 12, topSafe: 16, bottomSafe: 16 },
};

const PRESET_COLORS: Record<string, string> = {
  black: "#0b0b0d",
  silver: "#d7d8dc",
  "space-black": "#181a1f",
  titanium: "#837a72",
  "natural-titanium": "#9e9890",
};

function shade(hex: string, pct: number): string {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return hex;
  const k = (100 + pct) / 100;
  const to = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${to(parseInt(m[1], 16)).toString(16).padStart(2, "0")}${to(parseInt(m[2], 16)).toString(16).padStart(2, "0")}${to(parseInt(m[3], 16)).toString(16).padStart(2, "0")}`;
}

/**
 * Adapted from 21st.dev `lovesickfromthe6ix/iphone-mockup` for InboxHog.
 * Renders a calibrated iPhone hardware bezel with Dynamic Island & home indicator.
 */
export function IPhoneMockup({
  model = "15-pro",
  color = "natural-titanium",
  scale = 0.72,
  bezel,
  radius,
  shadow = true,
  screenBg = "#FFFFFF",
  showDynamicIsland,
  safeArea = true,
  showHomeIndicator = true,
  className,
  style,
  children,
}: IPhoneMockupProps) {
  const spec = DEVICE_SPECS[model];
  const resolvedRadius = radius ?? spec.radius;
  const resolvedBezel = bezel ?? spec.bezel;
  const outerWidth = spec.w + resolvedBezel * 2;
  const outerHeight = spec.h + resolvedBezel * 2;
  const outerRadius = resolvedRadius + resolvedBezel;
  const colorHex = PRESET_COLORS[color] ?? color;
  const useIsland =
    typeof showDynamicIsland === "boolean" ? showDynamicIsland : Boolean(spec.island);

  return (
    <div
      className={className}
      style={{
        width: Math.round(outerWidth * scale),
        height: Math.round(outerHeight * scale),
        position: "relative",
        ...style,
      }}
    >
      <div
        style={{
          width: outerWidth,
          height: outerHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          borderRadius: outerRadius,
          padding: resolvedBezel,
          background: `linear-gradient(145deg, ${shade(colorHex, 14)} 0%, ${colorHex} 45%, ${shade(colorHex, -22)} 100%)`,
          boxShadow:
            typeof shadow === "string"
              ? shadow
              : shadow
                ? "0 30px 70px rgba(15, 23, 42, 0.24), 0 8px 20px rgba(15, 23, 42, 0.14), inset 0 0 0 1px rgba(255,255,255,0.28)"
                : "none",
          boxSizing: "border-box",
          position: "relative",
        }}
        aria-label={`iPhone mockup (${model})`}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: resolvedRadius,
            background: screenBg,
            position: "relative",
            overflow: "hidden",
            boxShadow:
              "inset 0 0 0 3px #0b0d12, inset 0 8px 18px rgba(0,0,0,0.06)",
          }}
        >
          {useIsland && spec.island && (
            <div
              aria-hidden
              style={{
                position: "absolute",
                top: 14,
                left: "50%",
                transform: "translateX(-50%)",
                width: spec.island.w,
                height: spec.island.h,
                borderRadius: spec.island.r,
                background: "#090a0d",
                zIndex: 10,
              }}
            />
          )}

          <div
            style={{
              position: "absolute",
              inset: safeArea
                ? `${spec.topSafe}px 0px ${spec.bottomSafe}px 0px`
                : "0px",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              zIndex: 1,
            }}
          >
            {children}
          </div>

          {showHomeIndicator && (
            <div
              aria-hidden
              style={{
                position: "absolute",
                bottom: 10,
                left: "50%",
                transform: "translateX(-50%)",
                width: 132,
                height: 5,
                borderRadius: 999,
                background: "rgba(11,13,18,0.28)",
                zIndex: 10,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default IPhoneMockup;
