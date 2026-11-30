import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio, Video } from "@remotion/media";
import { saturation } from "@remotion/effects/saturation";
import { linearGradientTint } from "@remotion/effects/linear-gradient-tint";
import { contrast } from "@remotion/effects/contrast";
import { Circle, Highlight, Underline } from "@remotion/rough-notation";
import { loadFont as loadHand } from "@remotion/google-fonts/Caveat";
import { C, Tone, fit, italic, sans, serif, toneLine, toneText } from "./brand";
import { clamp, soft, useStyle } from "./reels";
import musicLevels from "./music-levels.json";

/*
 * The "premium" layer for story reels: real footage, film grain, light leaks, masked type reveals,
 * hand-drawn marks, a polaroid scene, a paper-card scene and a soft music bed.
 */

export const hand = loadHand("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily;

/* ---------- footage ---------- */

/** A slow-motion stock clip, gently zooming, darkened so text stays readable. */
export const ClipBg: React.FC<{ clip: string; len: number; dark?: number }> = ({ clip, len, dark = 0.62 }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, len], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: C.navyDeep, overflow: "hidden" }}>
      <AbsoluteFill style={{ scale: String(1.08 + t * 0.06) }}>
        <Video
          src={staticFile(`videos/${clip}`)}
          muted
          loop
          playbackRate={0.75}
          objectFit="cover"
          style={{ width: "100%", height: "100%" }}
          // Brand grade: calmer colour, then warm peach light at the top fading into navy at the bottom.
          effects={[
            saturation({ amount: 0.55 }),
            contrast({ amount: 1.08 }),
            linearGradientTint({ start: [0.5, 0], end: [0.5, 1], startColor: C.peach, endColor: C.navy2, amount: 0.45 }),
          ]}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(17,26,46,${dark - 0.3}) 0%, rgba(17,26,46,${dark - 0.1}) 35%, rgba(17,26,46,${Math.min(0.95, dark + 0.18)}) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/* ---------- film finish ---------- */

/** Subtle animated film grain and a soft vignette over everything. */
export const FilmFinish: React.FC = () => {
  const f = useCurrentFrame();
  const seed = Math.floor(f / 2) % 50;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.09, mixBlendMode: "overlay" }}>
        <filter id={`grain${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#grain${seed})`} />
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 70% at 50% 45%, transparent 60%, rgba(5,8,18,0.32) 100%)" }} />
    </AbsoluteFill>
  );
};

/** Warm light leak in the brand colours that blooms softly over a cut between scenes. */
export const LeakOverlay: React.FC<{ seed: number; tone: Tone }> = ({ seed, tone }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = interpolate(f, [0, durationInFrames - 1], [0, 1], clamp);
  const strength = Math.sin(t * Math.PI); // 0 → 1 → 0
  const a = toneLine(tone);
  const dir = seed % 2 ? -1 : 1;
  const x1 = 50 + dir * (t * 60 - 30);
  const x2 = 50 - dir * (t * 50 - 25);
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        mixBlendMode: "screen",
        opacity: strength * 0.75,
        background: `radial-gradient(ellipse 70% 55% at ${x1}% 30%, ${C.peach}cc 0%, transparent 60%),
          radial-gradient(ellipse 60% 70% at ${x2}% 75%, ${a}aa 0%, transparent 65%),
          radial-gradient(ellipse 40% 30% at ${x1 + 10}% 55%, #FFE3C8cc 0%, transparent 70%)`,
        filter: "blur(20px)",
      }}
    />
  );
};

/* ---------- type ---------- */

/** Each word rises from behind an invisible mask: the classic editorial reveal. */
export const MaskWords: React.FC<{ text: string; at: number; style?: React.CSSProperties; wordStyle?: React.CSSProperties; stagger?: number }> = ({
  text,
  at,
  style,
  wordStyle,
  stagger = 3.5,
}) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const words = String(text || "").split(" ").filter(Boolean);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: "0.24em", ...style }}>
      {words.map((w, i) => {
        const s = (at + i * stagger) * k;
        const t = interpolate(f, [s, s + 26 * k], [0, 1], { ...clamp, easing: Easing.bezier(0.2, 0.8, 0.2, 1) });
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.12em", marginBottom: "-0.12em" }}>
            <span style={{ display: "inline-block", translate: `0 ${(1 - t) * 110}%`, ...wordStyle }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

/** Highlighted words with a hand-drawn mark (underline, circle or highlighter) drawn on after they appear. */
export const Marked: React.FC<{ text: string; at: number; mark?: "underline" | "circle" | "highlight"; size: number; light?: boolean }> = ({
  text,
  at,
  mark = "underline",
  size,
  light,
}) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const words = String(text || "").split(" ").filter(Boolean).length;
  const drawAt = (at + words * 3.5 + 16) * k;
  const progress = interpolate(f, [drawAt, drawAt + 28 * k], [0, 1], { ...clamp, easing: soft });
  const color = toneLine(tone);
  const inner = (
    <MaskWords
      text={text}
      at={at}
      style={{ fontFamily: serif, fontWeight: 600, fontSize: size, lineHeight: 1.08 }}
      wordStyle={light ? { ...italic, color: C.berry } : { ...italic, ...toneText(tone), paddingRight: 6 }}
    />
  );
  const common = { progress, seed: 3, style: { display: "inline-block" } } as const;
  if (mark === "circle")
    return (
      <Circle {...common} color={color} strokeWidth={4} padding={{ left: 22, right: 22, top: 14, bottom: 14 }}>
        {inner}
      </Circle>
    );
  if (mark === "highlight")
    return (
      <Highlight {...common} color={light ? "rgba(242,160,123,0.38)" : "rgba(206,126,152,0.32)"}>
        {inner}
      </Highlight>
    );
  return (
    <Underline {...common} color={color} strokeWidth={5}>
      {inner}
    </Underline>
  );
};

/* ---------- polaroid scene ---------- */

export const PolaroidScene: React.FC<{ photo: string; caption: string; text?: string; i: number }> = ({ photo, caption, text, i }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const t = interpolate(f, [8 * k, 50 * k], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const sway = Math.sin(f / (40 * k)) * 1.2;
  const tilt = (i % 2 ? 4 : -4) + sway;
  const capT = interpolate(f, [55 * k, 85 * k], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "220px 120px 420px", flexDirection: "column", gap: 54 }}>
      <div
        style={{
          width: 700,
          background: "#FBF8F4",
          padding: "34px 34px 120px",
          boxShadow: "0 40px 90px rgba(0,0,0,0.45), 0 6px 18px rgba(0,0,0,0.25)",
          rotate: `${tilt * t + (1 - t) * (tilt * 3)}deg`,
          translate: `0 ${(1 - t) * 260}px`,
          opacity: t,
          position: "relative",
        }}
      >
        <div style={{ width: "100%", aspectRatio: "1 / 1.05", overflow: "hidden", background: "#ddd" }}>
          <Img src={staticFile(`photos/${photo}`)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(1.04 + t * 0.04) }} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 40,
            right: 40,
            bottom: 26,
            fontFamily: hand,
            fontWeight: 700,
            fontSize: fit(caption, 64, 24, 44),
            color: C.navy,
            textAlign: "center",
            opacity: capT,
            clipPath: `inset(0 ${(1 - capT) * 100}% 0 0)`,
          }}
        >
          {caption}
        </div>
        <div style={{ position: "absolute", top: -26, left: "50%", translate: "-50% 0", rotate: "-3deg", width: 200, height: 52, background: "rgba(242,160,123,0.55)", opacity: t }} />
      </div>
      {text ? (
        <MaskWords text={text} at={70} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(text, 70, 44, 50), lineHeight: 1.1, color: C.cream, justifyContent: "center", textAlign: "center" }} />
      ) : null}
    </AbsoluteFill>
  );
};

/* ---------- paper card scene ---------- */

export const CardScene: React.FC<{ kicker?: string; text: string; accent?: string; mark?: "underline" | "circle" | "highlight" }> = ({ kicker, text, accent, mark = "highlight" }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const t = interpolate(f, [4 * k, 40 * k], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "240px 110px 420px" }}>
      <div
        style={{
          width: "100%",
          background: "linear-gradient(180deg, #FBF7F2, #F4EDE5)",
          borderRadius: 28,
          padding: "70px 64px",
          boxShadow: "0 40px 90px rgba(0,0,0,0.4)",
          translate: `0 ${(1 - t) * 300}px`,
          opacity: t,
          display: "flex",
          flexDirection: "column",
          gap: 30,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", right: -60, top: -60, width: 260, height: 260, borderRadius: "50%", background: `radial-gradient(circle, ${toneLine(tone)}33, transparent 70%)` }} />
        {kicker ? (
          <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 26, letterSpacing: "0.26em", textTransform: "uppercase", color: toneLine(tone) }}>{kicker}</div>
        ) : null}
        <MaskWords text={text} at={22} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(text, 82, 40, 56), lineHeight: 1.08, color: C.navy }} />
        {accent ? <Marked text={accent} at={22 + text.split(" ").length * 3.5 + 10} mark={mark} size={fit(accent, 84, 26, 56)} light /> : null}
        <div style={{ fontFamily: hand, fontSize: 44, color: C.slate, opacity: interpolate(f, [100 * k, 125 * k], [0, 1], clamp), alignSelf: "flex-end" }}>— Anna</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- music ---------- */

// Each library track measured and levelled to the same loudness (the files vary by about 17 dB),
// with any silent intro skipped. Tracks added later fall back to 0.55.
const LEVELS: Record<string, { volume: number; start: number }> = musicLevels;

export const Music: React.FC<{ track?: string; frames: number }> = ({ track, frames }) => {
  const { fps } = useVideoConfig();
  if (!track) return null;
  const lv = LEVELS[track] || { volume: 0.55, start: 0 };
  return (
    <Audio
      src={staticFile(`music/${track}`)}
      trimBefore={Math.round(lv.start * fps)}
      volume={(f) => interpolate(f, [0, 20, frames - 45, frames - 1], [0, lv.volume, lv.volume, 0], clamp)}
    />
  );
};
