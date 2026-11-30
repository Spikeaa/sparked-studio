import React, { createContext, useContext } from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { BRAND, C, HANDLE, StyleProps, Tone, fit, italic, lining, paceFactor, sans, serif, toneLine, toneText } from "./brand";
import { Photo } from "./stills";

/*
 * Reels. Anna's brief: gentle and relaxing, slow fades, nothing that jolts.
 * Richness comes from slow-moving photos, soft light, floating sparkles and words that drift into focus.
 * Pace, look, accent colour and sparkles can be changed per post from the studio.
 */

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const soft = Easing.bezier(0.33, 0, 0.2, 1);

type Ctx = { k: number; tone: Tone };
export const Style = createContext<Ctx>({ k: 1, tone: "rose" });
export const useStyle = () => useContext(Style);

/** Fade + gentle rise + un-blur, starting at `at` and taking `len` frames (both scaled by pace). */
export const useIn = (at: number, len = 36) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const t = interpolate(f, [at * k, (at + len) * k], [0, 1], { ...clamp, easing: soft });
  return { opacity: t, translate: `0px ${(1 - t) * 26}px`, filter: `blur(${(1 - t) * 10}px)` } as React.CSSProperties;
};

/** Wrapper so the fade runs inside the scene (its own frame count and pace). */
export const In: React.FC<{ at: number; len?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ at, len, style, children }) => (
  <div style={{ ...useIn(at, len), ...style }}>{children}</div>
);

/** Words drift into focus one after another. */
export const SoftWords: React.FC<{ text: string; at: number; style?: React.CSSProperties; wordStyle?: React.CSSProperties }> = ({ text, at, style, wordStyle }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const words = String(text || "").split(" ");
  const stagger = Math.max(2.5, 5 - words.length / 12);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: "0.25em", ...style }}>
      {words.map((w, i) => {
        const s = (at + i * stagger) * k;
        const t = interpolate(f, [s, s + 34 * k], [0, 1], { ...clamp, easing: soft });
        return (
          <span key={i} style={{ display: "inline-block", opacity: t, translate: `0px ${(1 - t) * 18}px`, filter: `blur(${(1 - t) * 8}px)`, ...wordStyle }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Slow-moving navy backdrop with drifting colour. */
export const Backdrop: React.FC<{ tint?: string }> = ({ tint = C.rose }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: C.navyDeep, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1400, height: 1400, borderRadius: "50%", left: -460, top: -420, background: `radial-gradient(circle, ${C.navy2} 0%, transparent 65%)`, translate: `${Math.sin(f / 120) * 40}px ${Math.cos(f / 140) * 30}px` }} />
      <div style={{ position: "absolute", width: 1200, height: 1200, borderRadius: "50%", right: -520, bottom: -180, background: `radial-gradient(circle, ${tint}30 0%, transparent 62%)`, translate: `${Math.cos(f / 130) * 36}px ${Math.sin(f / 110) * 36}px` }} />
    </AbsoluteFill>
  );
};

/** A photo that slowly zooms and drifts, darkened for legible text. */
export const DriftPhoto: React.FC<{ file: string; dir?: number; dark?: number; len: number }> = ({ file, dir = 1, dark = 0.72, len }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, len], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: C.navyDeep, overflow: "hidden" }}>
      <Photo file={file} style={{ scale: String(1.06 + t * 0.1), translate: `${dir * (t * 40 - 20)}px ${-t * 24}px` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(17,26,46,${dark - 0.25}) 0%, rgba(17,26,46,${dark}) 40%, rgba(17,26,46,${Math.min(0.96, dark + 0.2)}) 100%)` }} />
    </AbsoluteFill>
  );
};

/** Soft warm light that drifts across the frame. */
export const Glow: React.FC = () => {
  const f = useCurrentFrame();
  const { tone } = useStyle();
  const x = 30 + Math.sin(f / 90) * 30;
  const y = 25 + Math.cos(f / 120) * 15;
  return (
    <AbsoluteFill style={{ mixBlendMode: "screen", pointerEvents: "none", background: `radial-gradient(ellipse 60% 40% at ${x}% ${y}%, ${toneLine(tone)}2e 0%, transparent 70%)` }} />
  );
};

/** Little lights floating gently upwards. */
export const Sparkles: React.FC<{ seed: string }> = ({ seed }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: 22 }).map((_, i) => {
        const x = random(`${seed}x${i}`) * 1080;
        const speed = 0.35 + random(`${seed}s${i}`) * 0.6;
        const y = (((random(`${seed}y${i}`) * 2200 - f * speed) % 2200) + 2200) % 2200 - 140;
        const size = 4 + random(`${seed}z${i}`) * 9;
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(f / (14 + i) + i));
        const fadeIn = interpolate(f, [0, 30], [0, 1], clamp);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + Math.sin(f / 40 + i) * 14,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              background: i % 3 === 0 ? C.peach : C.cream,
              opacity: tw * 0.75 * fadeIn,
              boxShadow: `0 0 ${size * 2.4}px ${size * 0.8}px ${i % 3 === 0 ? "rgba(242,160,123,0.45)" : "rgba(248,245,241,0.4)"}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const RKicker: React.FC<{ children: React.ReactNode; at?: number }> = ({ children, at = 0 }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const w = interpolate(f, [at * k, (at + 30) * k], [0, 64], { ...clamp, easing: soft });
  return (
    <div style={{ ...useIn(at, 30), fontFamily: sans, fontWeight: 600, fontSize: 30, letterSpacing: "0.26em", textTransform: "uppercase", color: toneLine(tone), display: "flex", alignItems: "center", gap: 22 }}>
      <span style={{ width: w, height: 3, backgroundColor: toneLine(tone), display: "inline-block" }} />
      {children}
    </div>
  );
};

export const Bug: React.FC = () => (
  <div style={{ ...useIn(0, 30), position: "absolute", top: 150, left: 90, fontFamily: serif, fontWeight: 600, fontSize: 40, color: C.cream, opacity: 0.85 }}>{BRAND}</div>
);

// Reels safe area: keep text clear of the top bar, caption and side buttons.
export const Safe: React.FC<{ children: React.ReactNode; justify?: "center" | "flex-end" }> = ({ children, justify = "center" }) => (
  <AbsoluteFill style={{ padding: "260px 150px 400px 90px", justifyContent: justify, gap: 40 }}>{children}</AbsoluteFill>
);

/** Layers shared by every scene: background, glow, sparkles, brand. */
const Scene: React.FC<{ photo?: string; look: string; len: number; dir?: number; sparkles: boolean; seed: string; tint?: string; children: React.ReactNode }> = ({
  photo,
  look,
  len,
  dir,
  sparkles,
  seed,
  tint,
  children,
}) => (
  <AbsoluteFill>
    {look === "photo" && photo ? <DriftPhoto file={photo} len={len} dir={dir} /> : <Backdrop tint={tint} />}
    <Glow />
    {sparkles ? <Sparkles seed={seed} /> : null}
    <Bug />
    {children}
  </AbsoluteFill>
);

const photoList = (photos?: string[], photo?: string) => {
  const list = (photos || []).filter(Boolean);
  if (photo && !list.length) list.push(photo);
  return list.length ? list : ["candles-dusk.jpg"];
};

/* ---------- Calm stat reel: question → stat → why → takeaway ---------- */

export type CalmStatReelProps = {
  hook: string;
  statLead: string;
  value: string;
  unit: string;
  why: string;
  takeaway: string;
  source: string;
  photo?: string;
  photos?: string[];
} & StyleProps;

const BASE_SCENES = [150, 200, 210, 210];
const BASE_T = 32;
export const calmStatFrames = (k: number) =>
  BASE_SCENES.reduce((a, b) => a + Math.round(b * k), 0) - Math.round(BASE_T * k) * (BASE_SCENES.length - 1);

/** Count up gently to the value, keeping its decimals and commas. */
export const CountUp: React.FC<{ value: string; at: number }> = ({ value, at }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const n = Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(n)) return <>{value}</>;
  const decimals = (String(value).split(".")[1] || "").length;
  const t = interpolate(f, [at * k, (at + 80) * k], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const shown = (n * t).toFixed(decimals);
  return <>{String(value).includes(",") ? Number(shown).toLocaleString("en-GB", { minimumFractionDigits: decimals }) : shown}</>;
};

export const DrawLine: React.FC<{ at: number; width?: number }> = ({ at, width = 520 }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const t = interpolate(f, [at * k, (at + 60) * k], [0, 1], { ...clamp, easing: soft });
  return (
    <svg width={width} height={24} style={{ overflow: "visible" }}>
      <line x1={0} y1={12} x2={width * t} y2={12} stroke={toneLine(tone)} strokeWidth={3} strokeLinecap="round" />
      <circle cx={width * t} cy={12} r={7 * t} fill={toneLine(tone)} />
    </svg>
  );
};

export const CalmStatReel: React.FC<CalmStatReelProps> = (p) => {
  const k = paceFactor(p.pace);
  const tone = p.tone || "rose";
  const look = p.look || "photo";
  const sparkles = p.sparkles !== false;
  const photos = photoList(p.photos, p.photo);
  const ph = (i: number) => photos[i % photos.length];
  const len = BASE_SCENES.map((d) => Math.round(d * k));
  const T = Math.round(BASE_T * k);
  const t = () => <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T })} />;

  return (
    <Style.Provider value={{ k, tone }}>
      <AbsoluteFill style={{ backgroundColor: C.navyDeep }}>
        <TransitionSeries>
          <TransitionSeries.Sequence durationInFrames={len[0]}>
            <Scene photo={ph(1)} look={look} len={len[0]} dir={1} sparkles={sparkles} seed="a">
              <Safe>
                <RKicker at={12}>Something to think about</RKicker>
                <SoftWords text={p.hook} at={30} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(p.hook, 104, 40), lineHeight: 1.06, color: C.cream }} />
              </Safe>
            </Scene>
          </TransitionSeries.Sequence>
          {t()}
          <TransitionSeries.Sequence durationInFrames={len[1]}>
            <Scene photo={ph(2)} look={look} len={len[1]} dir={-1} sparkles={sparkles} seed="b" tint={C.peach}>
              <Safe>
                <SoftWords text={p.statLead} at={12} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(p.statLead, 66, 60), lineHeight: 1.12, color: C.cream }} />
                <In at={50} len={40} style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
                  <span style={{ fontFamily: serif, fontWeight: 700, fontSize: fit(p.value, 250, 5, 150), lineHeight: 0.95, ...toneText(tone), ...lining, paddingRight: 8 }}>
                    <CountUp value={p.value} at={52} />
                  </span>
                  {p.unit ? <span style={{ fontFamily: serif, fontWeight: 500, fontSize: 60, color: C.cream }}>{p.unit}</span> : null}
                </In>
                <DrawLine at={70} />
                <In at={110} len={40} style={{ fontFamily: sans, fontSize: 24, color: "rgba(248,245,241,0.6)" }}>Source: {p.source}</In>
              </Safe>
            </Scene>
          </TransitionSeries.Sequence>
          {t()}
          <TransitionSeries.Sequence durationInFrames={len[2]}>
            <Scene photo={ph(3)} look={look} len={len[2]} dir={1} sparkles={sparkles} seed="c">
              <Safe>
                <RKicker at={12}>So why?</RKicker>
                <SoftWords text={p.why} at={32} style={{ fontFamily: serif, fontWeight: 500, fontSize: fit(p.why, 66, 110, 46), lineHeight: 1.22, color: C.cream }} />
              </Safe>
            </Scene>
          </TransitionSeries.Sequence>
          {t()}
          <TransitionSeries.Sequence durationInFrames={len[3]}>
            <Scene photo={ph(0)} look="photo" len={len[3]} dir={-1} sparkles={sparkles} seed="d">
              <Safe justify="flex-end">
                <SoftWords
                  text={p.takeaway}
                  at={20}
                  style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(p.takeaway, 92, 46), lineHeight: 1.08 }}
                  wordStyle={{ ...italic, ...toneText(tone), paddingRight: 6 }}
                />
                <In at={85} len={40} style={{ fontFamily: sans, fontWeight: 500, fontSize: 30, color: "rgba(248,245,241,0.85)" }}>
                  Personal matchmaking in London · {HANDLE}
                </In>
              </Safe>
            </Scene>
          </TransitionSeries.Sequence>
        </TransitionSeries>
      </AbsoluteFill>
    </Style.Provider>
  );
};

/* ---------- Quote reel: photos dissolve slowly while the quote drifts in ---------- */

export type QuoteReelProps = { kicker: string; lead: string; accent: string; photo?: string; photos?: string[] } & StyleProps;
export const quoteReelFrames = (k: number) => Math.round(360 * k);

export const QuoteReel: React.FC<QuoteReelProps> = (p) => {
  const f = useCurrentFrame();
  const k = paceFactor(p.pace);
  const tone = p.tone || "rose";
  const total = quoteReelFrames(k);
  const photos = photoList(p.photos, p.photo).slice(0, 3);
  const seg = total / photos.length;
  const fadeOut = interpolate(f, [total - 30, total], [1, 0], clamp);
  return (
    <Style.Provider value={{ k, tone }}>
      <AbsoluteFill style={{ backgroundColor: C.navyDeep }}>
        <AbsoluteFill style={{ opacity: fadeOut }}>
          {photos.map((file, i) => {
            const start = i * seg;
            const op = i === 0 ? 1 : interpolate(f, [start - 20 * k, start + 20 * k], [0, 1], clamp);
            const t = interpolate(f, [0, total], [0, 1], clamp);
            return (
              <AbsoluteFill key={file + i} style={{ opacity: op }}>
                <Photo file={file} style={{ scale: String(1.04 + t * 0.12), translate: `${(i % 2 ? -1 : 1) * (t * 30 - 15)}px 0px` }} />
              </AbsoluteFill>
            );
          })}
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(17,26,46,0.3) 0%, rgba(17,26,46,0.5) 35%, rgba(17,26,46,0.92) 62%, rgba(17,26,46,0.97) 100%)" }} />
          <Glow />
          {p.sparkles !== false ? <Sparkles seed="q" /> : null}
          <Bug />
          <Safe justify="flex-end">
            <RKicker at={20}>{p.kicker}</RKicker>
            <SoftWords text={p.lead} at={42} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(p.lead, 100, 42), lineHeight: 1.05, color: C.cream }} />
            <SoftWords
              text={p.accent}
              at={110}
              style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(p.accent, 116, 20), lineHeight: 1.02 }}
              wordStyle={{ ...italic, ...toneText(tone), paddingRight: 8 }}
            />
            <In at={190} len={40} style={{ fontFamily: sans, fontWeight: 500, fontSize: 30, color: "rgba(248,245,241,0.75)" }}>{HANDLE}</In>
          </Safe>
        </AbsoluteFill>
      </AbsoluteFill>
    </Style.Provider>
  );
};
