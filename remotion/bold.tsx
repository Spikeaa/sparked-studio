import React, { useEffect, useState } from "react";
import { AbsoluteFill, Easing, cancelRender, continueRender, delayRender, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { C, fontsReady, italic, sans, serifItalic, toneLine, toneSolid, toneText } from "./brand";
import { clamp, useStyle } from "./reels";
import { wrap } from "./typography";

/*
 * The "bold" design, taken from the London mums kinetic reel: heavy uppercase Inter paired with big
 * serif italic gradient words, full-screen brand colours, rolling numbers, glowing columns and a
 * stamp sticker. Anna found the original too fast ("boom boom boom"), so the motion here is gentle:
 * no camera shake, no flashes, no RGB glitch, and every beat lasts long enough to read.
 */

const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const W = 840; // usable width inside the reels safe area

export const heavy: React.CSSProperties = {
  fontFamily: sans,
  fontWeight: 900,
  textTransform: "uppercase",
  letterSpacing: "-0.04em",
  lineHeight: 0.92,
};

/** Accent gradient that stays readable on each background. */
const accentFill = (tone: any, bg: "dark" | "light" | "berry"): React.CSSProperties => {
  if (bg === "dark") return toneText(tone);
  const [a, b] = bg === "light" ? [C.berry, toneSolid(tone)] : ["#FFE6D6", C.peach];
  return { backgroundImage: `linear-gradient(95deg, ${a}, ${b})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };
};

/** Curly apostrophes and quotes. */
const smart = (t: string) => String(t || "").replace(/(w)'(w)/g, "$1’$2").replace(/'/g, "’").replace(/"(S)/g, "“$1").replace(/"/g, "”");

/** Wrap into as few lines as wrap() would, but with even lengths (no lonely last word). */
export const lines = (text: string, max: number) => {
  const t = smart(text);
  const first = wrap(t, max);
  if (first.length < 2) return first;
  for (let m = Math.ceil(t.length / first.length); m < max; m++) {
    const out = wrap(t, m);
    if (out.length === first.length) return out;
  }
  return first;
};

/** Heavy uppercase size so the longest line fills the width. */
// Measured with the real fonts at 100px; widths scale linearly with font size.
const heavyWidth = (t: string, numeric = false) =>
  measureText({ text: t.toUpperCase(), fontFamily: sans, fontWeight: "900", fontSize: 100, letterSpacing: "-4px", fontVariantNumeric: numeric ? "tabular-nums" : "normal" }).width;
const italicWidth = (t: string) => measureText({ text: t, fontFamily: serifItalic, fontWeight: "600", fontSize: 100, additionalStyles: { fontStyle: "italic" } }).width;
export const heavySize = (lines: string[], max: number, width = W, numeric = false) =>
  Math.min(max, Math.floor((100 * width) / Math.max(1, ...lines.map((l) => heavyWidth(l, numeric)))));
// Italic glyphs lean past their box, so leave a little room on the right.
export const italicSize = (lines: string[], max: number, width = W) => Math.min(max, Math.floor((100 * (width - 30)) / Math.max(1, ...lines.map(italicWidth))));

/** Holds the frame until the brand fonts are loaded, so every measurement uses the real fonts. */
export const FontGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("Loading brand fonts for text fitting"));
  useEffect(() => {
    fontsReady()
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return ready ? <>{children}</> : null;
};

/** Gentle pop: fades in from a slightly larger, blurred state. */
export const Pop: React.FC<{ at: number; origin?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({ at, origin = "left center", style, children }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const a = at * k;
  return (
    <div
      style={{
        opacity: interpolate(f, [a, a + 9 * k], [0, 1], clamp),
        scale: `${interpolate(f, [a, a + 22 * k], [1.14, 1], { ...clamp, easing: OUT })}`,
        filter: `blur(${interpolate(f, [a, a + 12 * k], [10, 0], clamp)}px)`,
        transformOrigin: origin,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Full-screen brand colour with a slow moving glow. */
export const SolidBg: React.FC<{ variant: "navy" | "berry" }> = ({ variant }) => {
  const f = useCurrentFrame();
  const x = 50 + Math.sin(f / 80) * 14;
  const y = 42 + Math.cos(f / 95) * 8;
  return (
    <AbsoluteFill style={{ backgroundColor: variant === "berry" ? C.berry : C.navyDeep }}>
      <AbsoluteFill
        style={{
          background:
            variant === "berry"
              ? `radial-gradient(circle at ${x}% ${y}%, ${C.peach}55 0%, transparent 60%)`
              : `radial-gradient(circle at ${x}% ${y}%, ${C.navy2} 0%, transparent 60%), radial-gradient(circle at 78% 82%, ${C.berry}44 0%, transparent 50%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/* ---------- bold text: heavy lines + italic gradient accent ---------- */

/** Frame (at calm pace) when the call-to-action button pops in. */
export const buttonAt = (text: string, accent?: string) => 8 + lines(text, 13).length * 8 + 14 + lines(accent || "", 15).length * 7 + 22;

export const BoldText: React.FC<{
  kicker?: string;
  text: string;
  accent?: string;
  button?: string;
  bg: "dark" | "light" | "berry";
  bottom?: boolean;
}> = ({ kicker, text, accent, button, bg, bottom }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, tone } = useStyle();
  const rows = lines(text, 13);
  const acc = lines(accent || "", 15);
  const size = heavySize(rows, 150);
  const aSize = italicSize(acc, 180);
  const ink = bg === "light" ? C.navy : C.cream;
  const accAt = 8 + rows.length * 8 + 14;
  const btnAt = buttonAt(text, accent) * k;
  const btn = spring({ frame: (f - btnAt) / k, fps, config: { damping: 13, mass: 0.8 } });
  return (
    <>
      {bottom ? (
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(17,26,46,0.35) 0%, rgba(17,26,46,0.1) 30%, rgba(17,26,46,0.82) 58%, rgba(17,26,46,0.97) 85%)" }} />
      ) : null}
      <AbsoluteFill style={{ justifyContent: bottom ? "flex-end" : "center", padding: bottom ? "0 150px 420px 90px" : "260px 150px 400px 90px" }}>
        {kicker ? (
          <Pop at={0}>
            <div style={{ ...heavy, fontSize: 34, letterSpacing: "0.16em", color: bg === "light" ? C.berry : bg === "berry" ? "#FFE6D6" : toneLine(tone), marginBottom: 28 }}>{smart(kicker)}</div>
          </Pop>
        ) : null}
        {rows.map((l, i) => (
          <Pop key={`l${i}`} at={8 + i * 8}>
            <div style={{ ...heavy, fontSize: size, color: ink }}>{l}</div>
          </Pop>
        ))}
        {acc.map((l, i) => (
          <Pop key={`a${i}`} at={accAt + i * 7}>
            <div style={{ ...italic, fontWeight: 600, fontSize: aSize, lineHeight: 1, ...accentFill(tone, bg), paddingRight: 16, paddingBottom: 8, marginTop: i ? 0 : 18 }}>{l}</div>
          </Pop>
        ))}
        {button ? (
          <div
            style={{
              alignSelf: "flex-start",
              marginTop: 44,
              backgroundColor: bg === "light" ? C.navy : C.cream,
              color: bg === "light" ? C.cream : C.berry,
              fontFamily: sans,
              fontWeight: 800,
              fontSize: 42,
              padding: "24px 44px",
              borderRadius: 999,
              whiteSpace: "nowrap",
              scale: `${btn}`,
              rotate: `${interpolate(btn, [0, 1], [-7, -2])}deg`,
              boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
            }}
          >
            {button}
          </div>
        ) : null}
      </AbsoluteFill>
    </>
  );
};

/* ---------- hook: one or two words per beat on changing brand colours ---------- */

export const hookChunks = (text: string) => {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const w of words) {
    const last = out[out.length - 1];
    if (last && last.split(" ").length < 2 && (last + " " + w).length <= 9) out[out.length - 1] = last + " " + w;
    else out.push(w);
  }
  while (out.length > 6) {
    // merge the two shortest neighbours
    let best = 0;
    for (let i = 1; i < out.length - 1; i++) if (out[i].length + out[i + 1].length < out[best].length + out[best + 1].length) best = i;
    out.splice(best, 2, out[best] + " " + out[best + 1]);
  }
  return out;
};
export const HOOK_BEAT = 26;

const HOOK_LOOKS = [
  { bg: C.navyDeep, ink: C.cream },
  { bg: C.berry, ink: C.cream },
  { bg: C.cream, ink: C.navy },
  { bg: C.navyDeep, ink: "grad" },
  { bg: C.berry, ink: C.cream },
  { bg: C.cream, ink: C.navy },
];

const HookChunk: React.FC<{ word: string; i: number; last: boolean; local: number; len: number }> = ({ word, i, last, local, len }) => {
  const { k, tone } = useStyle();
  const look = last ? { bg: i % 2 ? C.navyDeep : C.berry, ink: "italic" } : HOOK_LOOKS[i % HOOK_LOOKS.length];
  const isItalic = look.ink === "italic";
  const rows = lines(word, isItalic ? 9 : 8);
  const size = isItalic ? italicSize(rows, 330, 880) : heavySize(rows, 300, 880);
  const fill: React.CSSProperties = isItalic ? (look.bg === C.berry ? accentFill(tone, "berry") : toneText(tone)) : look.ink === "grad" ? toneText(tone) : { color: look.ink };
  return (
    <AbsoluteFill style={{ backgroundColor: look.bg, justifyContent: "center", alignItems: "center", overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 45%, ${look.bg === C.cream ? C.peach + "30" : C.peach + "26"} 0%, transparent 60%)` }} />
      <div
        style={{
          textAlign: "center",
          padding: "0 70px",
          opacity: interpolate(local, [0, 5 * k], [0, 1], clamp),
          scale: `${interpolate(local, [0, 16 * k], [1.22, 1], { ...clamp, easing: OUT }) * interpolate(local, [16 * k, len], [1, 1.05], clamp)}`,
          filter: `blur(${interpolate(local, [0, 9 * k], [12, 0], clamp)}px)`,
        }}
      >
        {rows.map((l, j) => (
          <div key={j} style={{ ...(isItalic ? { ...italic, fontWeight: 600, lineHeight: 0.95, paddingRight: 12 } : heavy), fontSize: size, ...fill }}>
            {l}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const HookScene: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const chunks = hookChunks(text);
  const beat = HOOK_BEAT * k;
  const idx = Math.min(chunks.length - 1, Math.floor(f / beat));
  const local = f - idx * beat;
  const fadeIn = interpolate(local, [0, 6 * k], [0, 1], clamp);
  return (
    <AbsoluteFill>
      {idx > 0 ? <HookChunk word={chunks[idx - 1]} i={idx - 1} last={false} local={beat + local} len={beat * 2} /> : null}
      <AbsoluteFill style={{ opacity: idx > 0 ? fadeIn : 1 }}>
        <HookChunk word={chunks[idx]} i={idx} last={idx === chunks.length - 1 && chunks.length > 1} local={local} len={beat * 2} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- big number: digits roll like a slot machine, rings ripple out ---------- */

const SlotDigit: React.FC<{ digit: number; land: number; spins: number; size: number; fill: React.CSSProperties }> = ({ digit, land, spins, size, fill }) => {
  const f = useCurrentFrame();
  const H = Math.round(size * 1.02);
  const pos = (t: number) => interpolate(t, [0, land], [0, spins * 10 + digit], { ...clamp, easing: Easing.bezier(0.2, 0.7, 0.2, 1) });
  const p = pos(f);
  const speed = Math.abs(p - pos(f - 1));
  const strip = Array.from({ length: spins * 10 + 10 }, (_, i) => i % 10);
  return (
    <div style={{ height: H, overflow: "hidden" }}>
      <div style={{ translate: `0px ${-p * H}px`, filter: `blur(${Math.min(9, speed * 5)}px)` }}>
        {strip.map((d, i) => (
          <div key={i} style={{ ...heavy, height: H, fontSize: size, lineHeight: `${H}px`, fontVariantNumeric: "tabular-nums", ...fill }}>
            {d}
          </div>
        ))}
      </div>
    </div>
  );
};

const Ripple: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  if (f < at) return null;
  const t = (f - at) / k;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", pointerEvents: "none" }}>
      {[0, 14].map((d) => (
        <div
          key={d}
          style={{
            position: "absolute",
            width: 240,
            height: 240,
            borderRadius: "50%",
            border: `${interpolate(t - d, [0, 60], [10, 1], clamp)}px solid ${C.peach}`,
            scale: `${interpolate(t - d, [0, 60], [0.5, 5], { ...clamp, easing: OUT })}`,
            opacity: interpolate(t - d, [0, 10, 60], [0, 0.55, 0], clamp),
          }}
        />
      ))}
      {Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.25;
        const dist = interpolate(t, [0, 80], [80, 470 + (i % 5) * 60], { ...clamp, easing: OUT });
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              width: 10 + (i % 4) * 5,
              height: 10 + (i % 4) * 5,
              borderRadius: "50%",
              backgroundColor: i % 2 ? C.peach : C.rose,
              translate: `${Math.cos(a) * dist}px ${Math.sin(a) * dist}px`,
              opacity: interpolate(t, [0, 8, 80], [0, 0.9, 0], clamp),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const BigNumber: React.FC<{ lead: string; value: string; unit?: string; label?: string; berry?: boolean }> = ({ lead, value, unit, label, berry }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const m = String(value || "").match(/^([^0-9]*)([0-9][0-9,.]*)(.*)$/);
  const pre = m ? m[1] : "";
  const num = m ? m[2] : String(value || "");
  const post = m ? m[3] : "";
  const size = heavySize([pre + num + post], 360, 790, true);
  const fill = berry ? accentFill(tone, "berry") : toneText(tone);
  const LAND = 58 * k;
  const digitIdx = num.split("").map((ch, i) => (/[0-9]/.test(ch) ? i : -1)).filter((i) => i >= 0);
  const leadLines = lines(lead, 24);
  const landPop = interpolate(f, [LAND, LAND + 6 * k, LAND + 24 * k], [1, 1.06, 1], clamp);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 50%, ${berry ? C.peach : C.berry}${f > LAND ? "55" : "22"} 0%, transparent 55%)`,
          scale: `${interpolate(f, [LAND, LAND + 40 * k], [0.85, 1.15], clamp)}`,
        }}
      />
      <Ripple at={LAND} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "250px 90px 380px" }}>
        {leadLines.map((l, i) => (
          <Pop key={i} at={4 + i * 6} origin="center">
            <div style={{ ...heavy, fontSize: leadLines.length > 2 ? 38 : 46, letterSpacing: "0.1em", lineHeight: 1.15, textAlign: "center", color: berry ? "#FFE6D6" : C.rose }}>{l}</div>
          </Pop>
        ))}
        <div style={{ display: "flex", alignItems: "flex-end", marginTop: 26, scale: `${landPop}` }}>
          {(pre + num + post).split("").map((ch, i) => {
            const j = i - pre.length;
            const d = digitIdx.indexOf(j);
            if (j >= 0 && j < num.length && d >= 0) {
              const land = LAND - (digitIdx.length - 1 - d) * 8 * k;
              return <SlotDigit key={i} digit={Number(ch)} land={land} spins={2 + (d % 2)} size={size} fill={fill} />;
            }
            return (
              <div key={i} style={{ ...heavy, fontSize: size, lineHeight: `${Math.round(size * 1.02)}px`, height: Math.round(size * 1.02), ...fill, opacity: interpolate(f, [LAND * 0.5, LAND], [0, 1], clamp) }}>
                {ch}
              </div>
            );
          })}
        </div>
        {unit ? (
          <div style={{ overflow: "hidden", marginTop: 4, paddingBottom: 8 }}>
            <div style={{ ...italic, fontWeight: 600, fontSize: Math.min(120, italicSize([unit], 120)), lineHeight: 1.05, color: C.cream, translate: `0px ${interpolate(f, [LAND + 6 * k, LAND + 26 * k], [150, 0], { ...clamp, easing: OUT })}px` }}>
              {unit}
            </div>
          </div>
        ) : null}
        {label ? (
          <Pop at={58 + 34} origin="center">
            <div style={{ fontFamily: sans, fontWeight: 500, fontSize: 34, lineHeight: 1.35, color: "rgba(248,245,241,0.85)", textAlign: "center", maxWidth: 820, marginTop: 30 }}>{smart(label)}</div>
          </Pop>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- columns: vertical bars grow with a soft spring, the highlight glows ---------- */

export const Columns: React.FC<{ title: string; accent?: string; bars: { label: string; value: number }[]; unit?: string; highlight?: number }> = ({ title, accent, bars: all, unit, highlight }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k, tone } = useStyle();
  const bars = (all || []).slice(0, 4);
  const vals = bars.map((b) => Number(b.value) || 0);
  const max = Math.max(...vals, 1);
  const min = Math.min(...vals);
  const floor = min > max * 0.6 ? min * 0.7 : 0;
  const hi = highlight ?? vals.indexOf(max);
  const decimals = Math.max(0, ...bars.map((b) => (String(b.value).split(".")[1] || "").length));
  const fmt = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const tLines = lines(title, 15);
  const tSize = heavySize(tLines, 112);
  const aLines = lines(accent || "", 17);
  const aSize = italicSize(aLines, 128);
  const head = tLines.length * tSize * 0.92 + (accent ? aLines.length * aSize + 18 : 0);
  const n = Math.max(1, bars.length);
  const gap = 30;
  const colW = Math.min(260, Math.floor((900 - gap * (n - 1)) / n));
  const MAXH = Math.max(320, 1920 - 250 - 330 - head - 60 - 130 - 120);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 75% 72%, ${C.berry}55 0%, transparent 55%)` }} />
      <div style={{ position: "absolute", top: 250, left: 90, right: 150 }}>
        {tLines.map((l, i) => (
          <Pop key={i} at={2 + i * 7}>
            <div style={{ ...heavy, fontSize: tSize, color: C.cream }}>{l}</div>
          </Pop>
        ))}
        {aLines.map((l, i) => (
          <Pop key={`a${i}`} at={10 + tLines.length * 7 + i * 6}>
            <div style={{ ...italic, fontWeight: 600, fontSize: aSize, lineHeight: 1, ...toneText(tone), paddingRight: 12, paddingBottom: 6, marginTop: i ? 0 : 14 }}>{l}</div>
          </Pop>
        ))}
      </div>
      <div style={{ position: "absolute", bottom: 330, left: 90, right: 90, display: "flex", justifyContent: "center", gap, alignItems: "flex-end" }}>
        {bars.map((b, i) => {
          const isHi = i === hi;
          const delay = (26 + i * 14) * k;
          const s = spring({ frame: (f - delay) / k, fps, config: { damping: 16, mass: 1, stiffness: 70 } });
          const v = Number(b.value) || 0;
          const h = ((v - floor) / (max - floor || 1)) * MAXH * s;
          const shown = floor + (v - floor) * Math.min(1, s);
          const txt = fmt(shown);
          const vSize = heavySize([fmt(v)], isHi ? 96 : 70, colW, true);
          const unitShort = unit && unit.length <= 7;
          return (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", width: colW }}>
              <div style={{ ...heavy, fontSize: vSize, fontVariantNumeric: "tabular-nums", marginBottom: 16, ...(isHi ? toneText(tone) : { color: "rgba(248,245,241,0.8)" }), opacity: interpolate(f, [delay, delay + 8 * k], [0, 1], clamp) }}>
                {txt}
              </div>
              {isHi && unitShort ? (
                <div style={{ ...italic, fontWeight: 600, fontSize: 44, color: C.cream, marginTop: -10, marginBottom: 12, opacity: interpolate(s, [0.8, 1], [0, 1], clamp) }}>{unit}</div>
              ) : null}
              <div
                style={{
                  width: "100%",
                  height: Math.max(0, h),
                  borderRadius: "26px 26px 0 0",
                  background: isHi ? `linear-gradient(180deg, ${C.peach}, ${C.berry})` : `linear-gradient(180deg, #6E7DA0, ${C.slate})`,
                  boxShadow: isHi ? `0 0 ${interpolate(s, [0, 1], [0, 80])}px ${C.peach}77` : "none",
                }}
              />
              <div style={{ fontFamily: sans, fontWeight: isHi ? 800 : 600, fontSize: b.label.length > 18 ? 26 : 32, color: isHi ? C.cream : "rgba(248,245,241,0.72)", marginTop: 20, textAlign: "center", lineHeight: 1.15, height: 120 }}>
                {b.label}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- change: then vs now, the year rolls forward and a stamp lands ---------- */

export const ChangeScene: React.FC<{ title?: string; points: { label: string; value: number | string }[]; unit?: string }> = ({ title, points, unit }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k } = useStyle();
  const a = points[0];
  const b = points[points.length - 1];
  const LANDING = 72 * k;
  const ya = Number(a.label);
  const yb = Number(b.label);
  const years = /^\d{4}$/.test(String(a.label)) && /^\d{4}$/.test(String(b.label));
  const moving = f > 20 * k && f < LANDING;
  const yearText = years ? String(Math.round(interpolate(f, [20 * k, LANDING], [ya, yb], { ...clamp, easing: Easing.bezier(0.45, 0, 0.2, 1) }))) : f < LANDING ? String(a.label) : String(b.label);
  const va = Number(a.value);
  const vb = Number(b.value);
  const dec = Math.max(...[a.value, b.value].map((v) => (String(v).split(".")[1] || "").length));
  // Switch to the new value the moment the year shows the new year, never before or after.
  const atEnd = years ? yearText === String(yb) : f >= LANDING;
  const value = atEnd ? String(b.value) : String(a.value);
  // Only the two real figures are ever shown: hide the number while the years in between roll past.
  const atStart = years ? yearText === String(ya) : f < LANDING;
  const showValue = atStart || atEnd;
  const valPop = interpolate(f, [LANDING, LANDING + 6 * k, LANDING + 20 * k], [1, 1.18, 1], clamp);
  const diff = vb - va;
  const stamp = Number.isFinite(diff) && diff !== 0 ? `${diff > 0 ? "+" : "−"}${Math.abs(diff).toLocaleString("en-GB", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${unit ? " " + unit : ""}` : "";
  const st = spring({ frame: (f - LANDING - 16 * k) / k, fps, config: { damping: 12, mass: 0.7 } });
  const ySize = heavySize([String(a.label), String(b.label)], 300, 860, true);
  const vSize = heavySize([String(a.value), String(b.value)], 220, unit ? 560 : 860, true);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <SolidBg variant="berry" />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "250px 90px 380px" }}>
        {title ? (
          <Pop at={2} origin="center">
            <div style={{ ...heavy, fontSize: 40, letterSpacing: "0.12em", lineHeight: 1.2, color: C.cream, opacity: 0.9, textAlign: "center", marginBottom: 24 }}>
              {lines(title, 26).map((l, i) => <div key={i}>{l}</div>)}
            </div>
          </Pop>
        ) : null}
        <Pop at={8} origin="center">
          <div style={{ ...heavy, fontSize: ySize, color: C.cream, fontVariantNumeric: "tabular-nums", filter: `blur(${moving ? 2.5 : 0}px)` }}>{yearText}</div>
        </Pop>
        <Pop at={16} origin="center">
          <div style={{ display: "flex", alignItems: "baseline", gap: 22, marginTop: 34 }}>
            <span style={{ ...heavy, fontSize: vSize, color: C.navyDeep, fontVariantNumeric: "tabular-nums", display: "inline-block", scale: `${valPop}`, opacity: showValue ? 1 : 0 }}>{value}</span>
            {unit ? <span style={{ ...italic, fontWeight: 600, fontSize: 90, color: C.cream }}>{unit}</span> : null}
          </div>
        </Pop>
        {stamp ? (
          <div
            style={{
              marginTop: 70,
              ...heavy,
              fontSize: heavySize([stamp], 130, 820 - 88),
              color: C.navyDeep,
              backgroundColor: C.cream,
              padding: "20px 44px 10px",
              borderRadius: 24,
              rotate: "-6deg",
              scale: `${f < LANDING + 16 * k ? 0 : interpolate(st, [0, 1], [1.8, 1])}`,
              opacity: interpolate(st, [0, 0.2], [0, 1], clamp),
              boxShadow: "0 30px 80px rgba(0,0,0,0.3)",
              whiteSpace: "nowrap",
            }}
          >
            {stamp}
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
