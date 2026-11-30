import React from "react";
import { Img, getInputProps } from "remotion";

/*
 * Anna's logo, if she has uploaded one (My style page). The server passes it to every render as a
 * data URL in the "logo" input prop, so it works without rebuilding the Remotion bundle.
 * Where there is no logo, callers fall back to the "Sparked Connection" name in type.
 */

export const getLogo = (): string | undefined => {
  try {
    const p = getInputProps() as { logo?: unknown };
    return typeof p?.logo === "string" && p.logo ? p.logo : undefined;
  } catch {
    return undefined;
  }
};

/** The logo at a given height. On dark backgrounds it sits on a soft white card so any logo stays readable. */
export const Logo: React.FC<{ height: number; onDark?: boolean; maxWidth?: number; style?: React.CSSProperties }> = ({ height, onDark, maxWidth = 720, style }) => {
  const logo = getLogo();
  if (!logo) return null;
  const img = <Img src={logo} style={{ height, width: "auto", maxWidth, objectFit: "contain", display: "block" }} />;
  return onDark ? (
    <div style={{ background: "rgba(255,255,255,0.96)", borderRadius: 28, padding: `${Math.round(height * 0.16)}px ${Math.round(height * 0.24)}px`, display: "inline-flex", boxShadow: "0 10px 40px rgba(0,0,0,0.25)", ...style }}>{img}</div>
  ) : (
    <div style={{ display: "inline-flex", ...style }}>{img}</div>
  );
};
