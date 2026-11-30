import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { Underline } from "@remotion/rough-notation";
import { C, italic, sans, serif, toneLine, toneSolid, toneText } from "./brand";
import { clamp, soft, useStyle } from "./reels";
import { hand } from "./premium";

/*
 * Text styles. The same words can be set in very different ways, so reels stop looking alike:
 * poster (huge stacked words), caption (Instagram-style boxes), handwritten, sticker (paper strips),
 * frame (invitation-style border). "light" switches to a cream/blush background with dark ink.
 */

export type TextLook = "editorial" | "poster" | "caption" | "handwritten" | "sticker" | "frame";

/** Break text into lines of roughly `max` characters without splitting words. */
export const wrap = (text: string, max: number) => {
  const out: string[] = [];
  let line = "";
  for (const w of String(text || "").split(/\s+/).filter(Boolean)) {
    if (line && (line + " " + w).length > max) {
      out.push(line);
      line = w;
    } else line = line ? line + " " + w : w;
  }
  if (line) out.push(line);
  return out;
};

const ease = Easing.bezier(0.16, 1, 0.3, 1);

/** Light backgrounds: warm cream or soft blush, with a gentle moving glow. */
export const LightBg: React.FC<{ variant: "cream" | "blush" }> = ({ variant }) => {
  const f = useCurrentFrame();
  const { tone } = useStyle();
  const base = variant === "blush" ? "linear-gradient(180deg, #FBE9EE 0%, #F7DCE4 100%)" : "linear-gradient(180deg, #FBF7F2 0%, #F3EBE2 100%)";
  return (
    <AbsoluteFill style={{ background: base }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${30 + Math.sin(f / 90) * 15}% ${25 + Math.cos(f / 110) * 10}%, ${toneLine(tone)}26 0%, transparent 45%), radial-gradient(circle at 80% 85%, ${C.peach}24 0%, transparent 45%)`,
        }}
      />
    </AbsoluteFill>
  );
};

type P = { kicker?: string; text: string; accent?: string; light: boolean };

/* ---------- poster: huge stacked words ---------- */
const Poster: React.FC<P> = ({ kicker, text, accent, light }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const lines = [...wrap(text, 11).map((l) => ({ l, acc: false })), ...wrap(accent || "", 11).map((l) => ({ l, acc: true }))];
  const ink = light ? C.navy : C.cream;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "240px 110px 400px", gap: 4 }}>
      {kicker ? (
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 28, letterSpacing: "0.34em", textTransform: "uppercase", color: light ? C.berry : toneLine(tone), marginBottom: 26, opacity: interpolate(f, [0, 20 * k], [0, 1], clamp) }}>
          {kicker}
        </div>
      ) : null}
      {lines.map(({ l, acc }, i) => {
        const at = (8 + i * 9) * k;
        const t = interpolate(f, [at, at + 28 * k], [0, 1], { ...clamp, easing: ease });
        const size = Math.min(210, Math.round(1500 / Math.max(5, l.length)));
        return (
          <div
            key={i}
            style={{
              fontFamily: serif,
              fontWeight: acc ? 600 : 700,
              fontSize: size,
              lineHeight: 0.95,
              textAlign: "center",
              letterSpacing: acc ? 0 : "-0.01em",
              opacity: t,
              scale: String(1.12 - t * 0.12),
              filter: `blur(${(1 - t) * 10}px)`,
              ...(acc ? { ...italic, ...(light ? { color: toneSolid(tone) } : toneText(tone)), paddingRight: 10 } : { color: ink }),
            }}
          >
            {l}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- caption: Instagram-style text boxes ---------- */
const Caption: React.FC<P> = ({ kicker, text, accent, light }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const lines = [...wrap(text, 18).map((l) => ({ l, acc: false })), ...wrap(accent || "", 18).map((l) => ({ l, acc: true }))];
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "240px 120px 420px", gap: 14 }}>
      {kicker ? (
        <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 30, color: light ? C.navy : C.cream, marginBottom: 16, opacity: interpolate(f, [0, 16 * k], [0, 1], clamp) }}>{kicker}</div>
      ) : null}
      {lines.map(({ l, acc }, i) => {
        const at = (10 + i * 12) * k;
        const t = interpolate(f, [at, at + 20 * k], [0, 1], { ...clamp, easing: ease });
        return (
          <div
            key={i}
            style={{
              fontFamily: sans,
              fontWeight: 700,
              fontSize: 64,
              lineHeight: 1.15,
              padding: "10px 26px 14px",
              borderRadius: 18,
              background: acc ? toneSolid(tone) : light ? C.navy : "#FFFFFF",
              color: acc ? "#fff" : light ? "#fff" : C.navy,
              boxShadow: "0 10px 26px rgba(0,0,0,0.18)",
              opacity: t,
              scale: String(0.85 + t * 0.15),
              rotate: `${(i % 2 ? 1 : -1) * (1 - t) * 4}deg`,
            }}
          >
            {l}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- handwritten: words written on screen ---------- */
const Handwritten: React.FC<P> = ({ kicker, text, accent, light }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const lines = wrap(text, 16);
  const accLines = wrap(accent || "", 16);
  const ink = light ? C.navy : C.cream;
  const per = 26;
  const accStart = 10 + lines.length * per + 6;
  const underline = interpolate(f, [(accStart + accLines.length * per) * k, (accStart + accLines.length * per + 24) * k], [0, 1], { ...clamp, easing: soft });
  const writeLine = (l: string, i: number, start: number, color: string, size: number) => {
    const t = interpolate(f, [(start + i * per) * k, (start + i * per + per) * k], [0, 1], clamp);
    return (
      <div key={l + i} style={{ fontFamily: hand, fontWeight: 700, fontSize: size, lineHeight: 1.05, color, clipPath: `inset(-20% ${(1 - t) * 100}% -20% 0)` }}>
        {l}
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: "250px 130px 420px 100px", gap: 6 }}>
      {kicker ? <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 26, letterSpacing: "0.28em", textTransform: "uppercase", color: light ? C.berry : toneLine(tone), marginBottom: 20 }}>{kicker}</div> : null}
      {lines.map((l, i) => writeLine(l, i, 10, ink, 120))}
      {accLines.length ? (
        <div style={{ marginTop: 14, alignSelf: "flex-start" }}>
          <Underline progress={underline} color={toneLine(tone)} strokeWidth={6} seed={5}>
            <div>{accLines.map((l, i) => writeLine(l, i, accStart, light ? toneSolid(tone) : toneLine(tone), 128))}</div>
          </Underline>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/* ---------- sticker: lines on tilted paper strips ---------- */
const Sticker: React.FC<P> = ({ kicker, text, accent, light }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const lines = [...wrap(text, 16).map((l) => ({ l, acc: false })), ...wrap(accent || "", 16).map((l) => ({ l, acc: true }))];
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "flex-start", padding: "250px 120px 420px 100px", gap: 22 }}>
      {kicker ? (
        <div style={{ fontFamily: hand, fontWeight: 700, fontSize: 60, color: light ? C.navy : C.cream, rotate: "-4deg", marginBottom: 10, opacity: interpolate(f, [0, 18 * k], [0, 1], clamp) }}>{kicker}</div>
      ) : null}
      {lines.map(({ l, acc }, i) => {
        const at = (10 + i * 12) * k;
        const t = interpolate(f, [at, at + 24 * k], [0, 1], { ...clamp, easing: ease });
        const rot = [-2.2, 1.6, -1.2, 2.4, -1.8][i % 5];
        return (
          <div
            key={i}
            style={{
              background: acc ? "#F8DDE6" : "#FBF7F2",
              padding: "14px 30px 18px",
              fontFamily: serif,
              fontWeight: 600,
              fontSize: 76,
              lineHeight: 1.05,
              color: acc ? C.berry : C.navy,
              ...(acc ? italic : {}),
              boxShadow: "0 14px 30px rgba(0,0,0,0.28)",
              rotate: `${rot}deg`,
              translate: `${(1 - t) * (i % 2 ? 160 : -160)}px 0`,
              opacity: t,
              marginLeft: i % 2 ? 40 : 0,
              clipPath: "polygon(0 4%, 3% 0, 97% 2%, 100% 0, 99% 96%, 96% 100%, 2% 98%, 0 100%)",
            }}
          >
            {l}
          </div>
        );
      })}
      <div style={{ width: 150, height: 40, background: `${toneLine(tone)}88`, rotate: "-6deg", marginTop: -8, marginLeft: 40, opacity: interpolate(f, [(20 + lines.length * 12) * k, (34 + lines.length * 12) * k], [0, 1], clamp) }} />
    </AbsoluteFill>
  );
};

/* ---------- frame: invitation-style border ---------- */
const Frame: React.FC<P> = ({ kicker, text, accent, light }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const W = 820;
  const H = 1050;
  const per = 2 * (W + H);
  const draw = interpolate(f, [0, 60 * k], [0, 1], { ...clamp, easing: soft });
  const ink = light ? C.navy : C.cream;
  const line = light ? `${C.navy}55` : "rgba(248,245,241,0.55)";
  const textT = interpolate(f, [30 * k, 60 * k], [0, 1], { ...clamp, easing: ease });
  const accT = interpolate(f, [55 * k, 85 * k], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingBottom: 160 }}>
      <div style={{ position: "relative", width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 34, padding: "0 80px", textAlign: "center" }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <rect x={0} y={0} width={W} height={H} fill="none" stroke={line} strokeWidth={2} strokeDasharray={per} strokeDashoffset={per * (1 - draw)} />
          <rect x={18} y={18} width={W - 36} height={H - 36} fill="none" stroke={toneLine(tone)} strokeWidth={2} strokeDasharray={per} strokeDashoffset={per * (1 - draw)} />
        </svg>
        <div style={{ fontSize: 46, color: toneLine(tone), opacity: textT }}>♥</div>
        {kicker ? <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 24, letterSpacing: "0.34em", textTransform: "uppercase", color: light ? C.berry : toneLine(tone), opacity: textT }}>{kicker}</div> : null}
        <div style={{ fontFamily: serif, fontWeight: 600, fontSize: text.length > 40 ? 68 : 84, lineHeight: 1.1, color: ink, opacity: textT, translate: `0 ${(1 - textT) * 20}px` }}>{text}</div>
        {accent ? (
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: accent.length > 26 ? 68 : 84, lineHeight: 1.1, ...italic, ...(light ? { color: toneSolid(tone) } : toneText(tone)), opacity: accT, translate: `0 ${(1 - accT) * 20}px`, paddingRight: 8 }}>
            {accent}
          </div>
        ) : null}
        <div style={{ width: 120 * accT, height: 2, background: toneLine(tone) }} />
      </div>
    </AbsoluteFill>
  );
};

export const StyledText: React.FC<P & { look: TextLook }> = ({ look, ...p }) => {
  if (look === "poster") return <Poster {...p} />;
  if (look === "caption") return <Caption {...p} />;
  if (look === "handwritten") return <Handwritten {...p} />;
  if (look === "sticker") return <Sticker {...p} />;
  if (look === "frame") return <Frame {...p} />;
  return null;
};
