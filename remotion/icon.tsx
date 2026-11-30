import React from "react";
import { AbsoluteFill } from "remotion";

/** The app's icon (desktop shortcut and window): a white heart on the brand berry-to-peach tile. */
export const AppIcon: React.FC = () => (
  <AbsoluteFill style={{ background: "transparent", alignItems: "center", justifyContent: "center" }}>
    <div style={{ width: 232, height: 232, borderRadius: 56, background: "linear-gradient(135deg, #F2A07B 0%, #CE7E98 45%, #B2345E 100%)", display: "grid", placeItems: "center", boxShadow: "inset 0 -8px 20px rgba(0,0,0,0.12)" }}>
      <svg width={132} height={120} viewBox="-70 -70 140 120">
        <path d="M0 30 C-40 0 -58 -32 -32 -50 C-16 -60 0 -50 0 -36 C0 -50 16 -60 32 -50 C58 -32 40 0 0 30 Z" fill="#fff" />
      </svg>
    </div>
  </AbsoluteFill>
);
