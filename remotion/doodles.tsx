import React from "react";
import { interpolate, useCurrentFrame, Easing } from "remotion";
import { useStyle } from "./reels";
import { toneLine } from "./brand";

/*
 * Doodles: small hand-drawn animations that draw themselves in a top corner of a Bold scene.
 * Gentle on purpose (Anna dislikes anything flashy): slow draw-on, a soft float, a fade before the cut.
 * Kinds: hearts (three outline hearts drifting up), sparkle (twinkling stars), arrow (a curved arrow
 * pointing at the words), rings (two interlinked rings).
 */

export type DoodleKind = "hearts" | "sparkle" | "arrow" | "rings";
export const DOODLES: DoodleKind[] = ["hearts", "sparkle", "arrow", "rings"];

const ease = Easing.bezier(0.33, 0, 0.2, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const HEART = "M0 30 C-40 0 -58 -32 -32 -50 C-16 -60 0 -50 0 -36 C0 -50 16 -60 32 -50 C58 -32 40 0 0 30 Z";

/** A path that draws itself from `at` over `dur` frames. */
const Draw: React.FC<{ d: string; at: number; dur: number; color: string; width?: number; transform?: string }> = ({ d, at, dur, color, width = 5, transform }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const p = interpolate(f, [at * k, (at + dur) * k], [0, 1], { ...clamp, easing: ease });
  return <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" transform={transform} />;
};

export const Doodle: React.FC<{ kind: string; i: number; len: number; color?: string }> = ({ kind, i, len, color: forced }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  if (!DOODLES.includes(kind as DoodleKind)) return null;
  const color = forced || toneLine(tone);
  const left = i % 2 === 1; // alternate corners so two doodles in a reel don't sit in the same place
  const fadeOut = interpolate(f, [len - 22 * k, len - 6 * k], [1, 0], clamp);
  const float = Math.sin(f / (40 * k)) * 6;
  const at = 14;

  let art: React.ReactNode = null;
  if (kind === "hearts")
    art = [0, 1, 2].map((j) => {
      const start = (at + j * 14) * k;
      const rise = interpolate(f, [start, start + 120 * k], [0, -70], { ...clamp, easing: ease });
      const o = interpolate(f, [start, start + 18 * k], [0, 1], clamp);
      const x = [40, 120, 82][j];
      const s = [0.62, 0.44, 0.34][j];
      return (
        <g key={j} opacity={o} transform={`translate(${x} ${150 + rise + j * 10}) scale(${s})`}>
          <Draw d={HEART} at={at + j * 14} dur={36} color={color} width={7} />
        </g>
      );
    });
  if (kind === "sparkle")
    art = [0, 1, 2].map((j) => {
      const start = (at + j * 12) * k;
      const grow = interpolate(f, [start, start + 26 * k], [0, 1], { ...clamp, easing: ease });
      const twinkle = 0.75 + 0.25 * Math.sin((f - start) / (14 * k) + j * 2);
      const [x, y, s] = [[60, 70, 1], [140, 130, 0.65], [50, 170, 0.5]][j];
      return (
        <path
          key={j}
          d="M0 -30 C3 -6 6 -3 30 0 C6 3 3 6 0 30 C-3 6 -6 3 -30 0 C-6 -3 -3 -6 0 -30 Z"
          fill={color}
          opacity={grow * twinkle}
          transform={`translate(${x} ${y}) scale(${s * grow})`}
        />
      );
    });
  if (kind === "arrow")
    art = (
      <g transform={left ? "translate(200 0) scale(-1 1)" : undefined}>
        <Draw d="M170 30 C120 20 70 50 60 110 C55 140 60 165 70 185" at={at} dur={34} color={color} width={6} />
        <Draw d="M48 160 L70 188 L94 166" at={at + 30} dur={14} color={color} width={6} />
      </g>
    );
  if (kind === "rings")
    art = (
      <>
        <Draw d="M75 60 a45 45 0 1 0 0.1 0" at={at} dur={34} color={color} width={6} transform="translate(0 40)" />
        <Draw d="M130 60 a45 45 0 1 0 0.1 0" at={at + 14} dur={34} color={color} width={6} transform="translate(0 40)" />
      </>
    );

  return (
    <svg
      width={210}
      height={230}
      viewBox="0 0 210 230"
      style={{ position: "absolute", top: 300 + float, [left ? "left" : "right"]: left ? 80 : 150, opacity: fadeOut, overflow: "visible", pointerEvents: "none", filter: "drop-shadow(0 2px 10px rgba(0,0,0,0.25))" }}
    >
      {art}
    </svg>
  );
};
