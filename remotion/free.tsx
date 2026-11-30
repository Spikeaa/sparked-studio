import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { C, sans, serif, serifItalic, toneLine, toneSolid } from "./brand";
import { clamp, DriftPhoto, useStyle } from "./reels";
import { ClipBg, hand } from "./premium";
import { getLogo, Logo } from "./logo";
import { toContent } from "./designs/common";

/*
 * Free layouts: Claude designs every scene from building blocks instead of picking a ready-made scene.
 * A scene is a description (no code): a background, then elements (text, shapes, images, a button, a
 * counting number), each with a position, a size, a font, a colour and a motion. This file draws it.
 *
 * The brand is locked here, whatever the description says:
 * - only brand colours and brand fonts;
 * - everything stays inside the area Instagram/TikTok don't cover (no text under the buttons or caption);
 * - text is sized to fit its box with the real fonts, and never runs over its line limit;
 * - text that wouldn't be readable on its background is switched to cream or navy;
 * - motion is calm (no shakes, flashes or slams), and follows the reel's pace.
 */

const W = 1080;
const H = 1920;
// Safe area: clear of the status bar and profile row at the top, the like/comment buttons on the right,
// and the caption at the bottom.
const SAFE = { x: 80, y: 250, w: 850, h: 1250 };

/* ---------------- colours ---------------- */

const PALETTE: Record<string, string> = {
  navy: C.navy,
  ink: C.navyDeep,
  midnight: C.navy2,
  cream: C.cream,
  white: "#FFFFFF",
  sand: "#EFE6DA",
  blush: "#F8DDE6",
  rose: C.rose,
  peach: C.peach,
  berry: C.berry,
  slate: C.slate,
};
const colour = (name: unknown, tone: string, fallback: string, onDark = false) => {
  if (name === "accent") return onDark ? toneLine(tone as any) : toneSolid(tone as any);
  return PALETTE[String(name)] || fallback;
};
const lum = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0.5;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** Keep text readable: if it barely shows on what's behind it, use cream (on dark) or navy (on light). */
const readable = (fg: string, bg: string, min = 3) => (contrast(fg, bg) >= min ? fg : lum(bg) < 0.25 ? C.cream : C.navy);

/* ---------------- fonts and fitting ---------------- */

type FontKey = "serif" | "serif-italic" | "sans" | "sans-bold" | "heavy" | "hand" | "label";
const FONTS: Record<FontKey, { family: string; weight: string; italic?: boolean; upper?: boolean; track?: number; lh: number }> = {
  serif: { family: serif, weight: "600", lh: 1.06 },
  "serif-italic": { family: serifItalic, weight: "500", italic: true, lh: 1.08 },
  sans: { family: sans, weight: "500", lh: 1.36 },
  "sans-bold": { family: sans, weight: "700", lh: 1.16 },
  heavy: { family: sans, weight: "900", upper: true, track: -0.035, lh: 0.98 },
  hand: { family: hand, weight: "700", lh: 1.04 },
  label: { family: sans, weight: "600", upper: true, track: 0.26, lh: 1.3 },
};
const SIZES: Record<string, number> = { xs: 30, s: 40, m: 56, l: 78, xl: 108, xxl: 150 };
const MAX_LINES: Record<string, number> = { xs: 8, s: 7, m: 6, l: 5, xl: 4, xxl: 3 };

const widthCache = new Map<string, number>();
const wordWidth = (word: string, f: (typeof FONTS)[FontKey]) => {
  const key = `${f.family}|${f.weight}|${f.italic}|${f.track}|${word}`;
  let w = widthCache.get(key);
  if (w === undefined) {
    w = measureText({
      text: f.upper ? word.toUpperCase() : word,
      fontFamily: f.family,
      fontWeight: f.weight,
      fontSize: 100,
      letterSpacing: f.track ? `${f.track * 100}px` : undefined,
      additionalStyles: f.italic ? { fontStyle: "italic" } : undefined,
    }).width;
    widthCache.set(key, w);
  }
  return w;
};
/** Wrap words into lines that fit `width` at `size`. */
const wrap = (words: string[], f: (typeof FONTS)[FontKey], size: number, width: number) => {
  // words are drawn 0.26em apart, so measure with at least that gap
  const space = Math.max(wordWidth("a a", f) - wordWidth("aa", f), 26);
  const out: string[][] = [];
  let line: string[] = [];
  let w = 0;
  for (const word of words) {
    const ww = (wordWidth(word, f) * size) / 100;
    const add = line.length ? (space * size) / 100 + ww : ww;
    if (line.length && w + add > width) {
      out.push(line);
      line = [word];
      w = ww;
    } else {
      line.push(word);
      w += add;
    }
  }
  if (line.length) out.push(line);
  return out;
};
/** The largest size up to `want` where the text fits the width and the line limit. */
const fit = (text: string, f: (typeof FONTS)[FontKey], want: number, width: number, maxLines: number) => {
  const words = text.split(/\s+/).filter(Boolean);
  let size = want;
  for (let i = 0; i < 40; i++) {
    const longest = Math.max(...words.map((w) => (wordWidth(w, f) * size) / 100));
    const lines = wrap(words, f, size, width);
    if (longest <= width && lines.length <= maxLines) return { size, lines };
    size = Math.floor(size * 0.94);
    if (size < 22) break;
  }
  return { size: Math.max(22, size), lines: wrap(words, f, Math.max(22, size), width) };
};

/* ---------------- motion ---------------- */

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const useT = (atFrames: number, durFrames = 26) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  return interpolate(f, [atFrames, atFrames + durFrames * k], [0, 1], { ...clamp, easing: ease });
};
/** Entrance style for a block, by motion name. */
const enter = (anim: string, t: number): React.CSSProperties => {
  switch (anim) {
    case "none":
      return {};
    case "fade":
      return { opacity: t };
    case "slide-left":
      return { opacity: t, translate: `${(1 - t) * 70}px 0` };
    case "slide-right":
      return { opacity: t, translate: `${(t - 1) * 70}px 0` };
    case "scale":
      return { opacity: t, scale: `${0.9 + 0.1 * t}` };
    case "blur":
      return { opacity: t, filter: `blur(${(1 - t) * 14}px)` };
    case "drop":
      return { opacity: t, translate: `0 ${(t - 1) * 40}px` };
    default: // rise
      return { opacity: t, translate: `0 ${(1 - t) * 36}px` };
  }
};

/* ---------------- a box on the canvas ---------------- */

type Box = { x?: number; y?: number; w?: number; h?: number; anchor?: "top" | "center" | "bottom" };
const pct = (v: unknown, lo: number, hi: number, d: number) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : d));
const place = (b: Box = {}, defW = 100) => {
  const w = (pct(b.w, 8, 100, defW) / 100) * SAFE.w;
  const x = SAFE.x + (pct(b.x, 0, 100, 0) / 100) * SAFE.w;
  const left = Math.min(x, SAFE.x + SAFE.w - w);
  const y = SAFE.y + (pct(b.y, 0, 100, 40) / 100) * SAFE.h;
  const h = b.h != null ? (pct(b.h, 4, 100, 20) / 100) * SAFE.h : undefined;
  return { left, top: y, width: w, height: h, anchor: b.anchor || "top" };
};
const anchorStyle = (a: string): React.CSSProperties => (a === "center" ? { translate: "0 -50%" } : a === "bottom" ? { translate: "0 -100%" } : {});

/* ---------------- elements ---------------- */

type El = Record<string, any>;

const norm = (w: string) => w.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9']/g, "");
/** Which words to show in the accent colour: the highlight phrase where it appears (else each of its words, once). */
const highlightIndexes = (words: string[], highlight: string) => {
  const want = highlight.split(/\s+/).map(norm).filter(Boolean);
  const out = new Set<number>();
  if (!want.length) return out;
  const have = words.map(norm);
  for (let i = 0; i + want.length <= have.length; i++)
    if (want.every((w, j) => have[i + j] === w)) {
      for (let j = 0; j < want.length; j++) out.add(i + j);
      return out;
    }
  for (const w of want) {
    const i = have.indexOf(w);
    if (i >= 0) out.add(i);
  }
  return out;
};

/** Size, lines and height of a text block (used to draw it, and to keep blocks from overlapping). */
const measureBlock = (el: El, topOverride?: number, maxLinesOverride?: number) => {
  const font = FONTS[(el.font as FontKey) in FONTS ? (el.font as FontKey) : "serif"];
  const role = String(el.size || "l");
  const want = Number.isFinite(Number(el.size)) ? Math.max(24, Math.min(180, Number(el.size))) : SIZES[role] || SIZES.l;
  const p = place(el.box);
  const maxLines = maxLinesOverride || Math.max(1, Math.min(10, Number(el.maxLines) || MAX_LINES[role] || 5));
  const text = String(el.text || "").replace(/'/g, "’");
  const { size, lines } = fit(text, font, want, p.width - (font.italic ? 18 : 4), maxLines);
  const height = lines.length * size * font.lh + (el.chip ? size * 0.36 : 0);
  const top = topOverride ?? (p.anchor === "center" ? p.top - height / 2 : p.anchor === "bottom" ? p.top - height : p.top);
  return { font, size, lines, p, height, top, text };
};
type Block = ReturnType<typeof measureBlock>;
type Ctx = { tone: string; bgAt: (x: number, y: number) => string; frames: number };

const TextEl: React.FC<{ el: El; ctx: Ctx; m: Block }> = ({ el, ctx, m }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const { font, size, lines, p } = m;
  const at = pct(el.at, 0, 30, 0.3) * 30 * k;
  const behind = ctx.bgAt(p.left + p.width / 2, p.top);
  const onDark = lum(behind) < 0.25;
  const chip = el.chip ? colour(el.chip, ctx.tone, C.cream, onDark) : null;
  const base = readable(colour(el.color, ctx.tone, onDark ? C.cream : C.navy, onDark), chip || behind);
  const accent = readable(colour(el.accentColor || "accent", ctx.tone, C.berry, onDark), chip || behind, 2.2);
  const offsets = lines.map((_, i) => lines.slice(0, i).reduce((n, l) => n + l.length, 0));
  const hlSet = highlightIndexes(lines.flat(), String(el.highlight || ""));
  const isHlAt = (i: number, j: number) => hlSet.has(offsets[i] + j);
  const anim = String(el.anim || "rise");
  const out = el.out != null ? interpolate(f, [pct(el.out, 0, 30, 99) * 30 * k, (pct(el.out, 0, 30, 99) * 30 + 14) * k], [1, 0], clamp) : 1;
  const mark = el.mark === "underline" || el.mark === "marker" ? el.mark : null;
  const markT = interpolate(f, [at + 22 * k, at + 46 * k], [0, 1], { ...clamp, easing: ease });

  const style: React.CSSProperties = {
    fontFamily: font.family,
    fontWeight: font.weight as any,
    fontStyle: font.italic ? "italic" : "normal",
    textTransform: font.upper ? "uppercase" : "none",
    letterSpacing: font.track ? `${font.track}em` : undefined,
    fontSize: size,
    lineHeight: font.lh,
    color: base,
    textAlign: (["left", "center", "right"].includes(el.align) ? el.align : "left") as any,
  };
  const wordSpan = (w: string, i: number, j: number, extra: React.CSSProperties = {}) => (
    <span key={`${i}-${j}`} style={{ color: isHlAt(i, j) ? accent : base, position: "relative", display: "inline-block", ...extra }}>
      {mark && isHlAt(i, j) ? (
        <span style={{ position: "absolute", left: -4, right: -4, bottom: mark === "marker" ? "8%" : "-2%", height: mark === "marker" ? "40%" : 5, background: accent, opacity: mark === "marker" ? 0.28 : 0.9, transformOrigin: "left", scale: `${markT} 1`, borderRadius: 4, zIndex: -1 }} />
      ) : null}
      {w}
    </span>
  );

  let body: React.ReactNode;
  if (anim === "type") {
    const shown = Math.max(0, Math.floor((f - at) / (0.9 * k)));
    let n = 0;
    body = lines.map((ln, i) => (
      <div key={i} style={{ whiteSpace: "nowrap" }}>
        {ln.map((w, j) => {
          const start = n;
          n += w.length + 1;
          const vis = Math.max(0, Math.min(w.length, shown - start));
          // the whole word keeps its place (so lines don't jump); unrevealed letters are just invisible
          return (
            <span key={`${i}-${j}`} style={{ color: isHlAt(i, j) ? accent : base, marginRight: "0.26em", display: "inline-block" }}>
              {w.slice(0, vis)}
              <span style={{ opacity: 0 }}>{w.slice(vis)}</span>
            </span>
          );
        })}
      </div>
    ));
  } else if (anim === "words" || anim === "letters") {
    let n = 0;
    body = lines.map((ln, i) => (
      <div key={i} style={{ whiteSpace: "nowrap" }}>
        {ln.map((w, j) => {
          const idx = n++;
          const t = interpolate(f, [at + idx * (anim === "letters" ? 2 : 5) * k, at + (idx * (anim === "letters" ? 2 : 5) + 18) * k], [0, 1], { ...clamp, easing: ease });
          return wordSpan(w, i, j, { opacity: t, translate: `0 ${(1 - t) * 22}px`, marginRight: "0.26em" });
        })}
      </div>
    ));
  } else if (anim === "lines" || anim === "mask") {
    body = lines.map((ln, i) => {
      const t = interpolate(f, [at + i * 7 * k, at + (i * 7 + 26) * k], [0, 1], { ...clamp, easing: ease });
      return (
        <div key={i} style={{ overflow: "hidden", paddingBottom: "0.08em", marginBottom: "-0.08em" }}>
          <div style={{ translate: `0 ${(1 - t) * 105}%`, whiteSpace: "nowrap" }}>{ln.map((w, j) => wordSpan(w, i, j, { marginRight: "0.26em" }))}</div>
        </div>
      );
    });
  } else {
    const t = interpolate(f, [at, at + 26 * k], [0, 1], { ...clamp, easing: ease });
    body = <div style={enter(anim, t)}>{lines.map((ln, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{ln.map((w, j) => wordSpan(w, i, j, { marginRight: "0.26em" }))}</div>)}</div>;
  }
  const chipT = useT(at, 20);
  return (
    <div style={{ position: "absolute", left: p.left, top: m.top, width: p.width, opacity: out }}>
      {chip ? (
        <div style={{ display: "inline-block", background: chip, borderRadius: 18, padding: `${size * 0.18}px ${size * 0.34}px`, opacity: chipT, ...style }}>{body}</div>
      ) : (
        <div style={style}>{body}</div>
      )}
    </div>
  );
};

const ShapeEl: React.FC<{ el: El; ctx: Ctx }> = ({ el, ctx }) => {
  const { k } = useStyle();
  const p = place(el.box, 30);
  const at = pct(el.at, 0, 30, 0.2) * 30 * k;
  const t = useT(at, el.anim === "draw" || !el.anim ? 40 : 26);
  const behind = ctx.bgAt(p.left + p.width / 2, p.top);
  const col = colour(el.color, ctx.tone, lum(behind) < 0.25 ? C.peach : C.berry, lum(behind) < 0.25);
  const op = pct(el.opacity, 0.05, 1, 1);
  const h = p.height ?? p.width;
  const stroke = { fill: "none", stroke: col, strokeWidth: Math.max(2, Number(el.weight) || 4), strokeLinecap: "round" as const, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - t };
  const box: React.CSSProperties = { position: "absolute", left: p.left, top: p.top, width: p.width, height: h, ...anchorStyle(p.anchor), opacity: op, pointerEvents: "none" };
  switch (el.shape) {
    case "glow":
      return <div style={{ ...box, borderRadius: "50%", background: col, filter: `blur(${p.width * 0.22}px)`, opacity: op * 0.55 * t, scale: `${0.8 + 0.2 * t}` }} />;
    case "block":
      return <div style={{ ...box, background: col, borderRadius: Number(el.radius) || 0, transformOrigin: el.from === "right" ? "right" : el.from === "top" ? "top" : el.from === "bottom" ? "bottom" : "left", scale: el.from === "top" || el.from === "bottom" ? `1 ${t}` : `${t} 1` }} />;
    case "line":
      return <div style={{ ...box, height: Math.max(2, Number(el.weight) || 4), background: col, borderRadius: 4, transformOrigin: "left", scale: `${t} 1` }} />;
    case "circle":
      return (
        <svg style={box} viewBox="0 0 100 100" preserveAspectRatio="none">
          <ellipse cx={50} cy={50} rx={47} ry={47} {...stroke} strokeWidth={(stroke.strokeWidth * 100) / p.width} />
        </svg>
      );
    case "frame":
      return (
        <svg style={box} viewBox={`0 0 ${p.width} ${h}`}>
          <rect x={4} y={4} width={p.width - 8} height={h - 8} rx={Number(el.radius) || 26} {...stroke} />
        </svg>
      );
    case "heart":
      return (
        <svg style={box} viewBox="-70 -70 140 120">
          <path d="M0 30 C-40 0 -58 -32 -32 -50 C-16 -60 0 -50 0 -36 C0 -50 16 -60 32 -50 C58 -32 40 0 0 30 Z" {...stroke} strokeWidth={(stroke.strokeWidth * 140) / p.width} />
        </svg>
      );
    case "arc":
      return (
        <svg style={box} viewBox="0 0 100 100">
          <path d="M5 95 A90 90 0 0 1 95 5" {...stroke} strokeWidth={(stroke.strokeWidth * 100) / p.width} />
        </svg>
      );
    case "dots": {
      const n = 6;
      return (
        <svg style={box} viewBox={`0 0 ${n * 20} ${n * 20}`}>
          {Array.from({ length: n * n }).map((_, i) => (
            <circle key={i} cx={(i % n) * 20 + 10} cy={Math.floor(i / n) * 20 + 10} r={3} fill={col} opacity={interpolate(t, [i / (n * n) / 1.4, Math.min(1, i / (n * n) / 1.4 + 0.3)], [0, 1], clamp)} />
          ))}
        </svg>
      );
    }
    default:
      return null;
  }
};

const ImageEl: React.FC<{ el: El; ctx: Ctx; frames: number }> = ({ el, frames }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const file = String(el.file || "");
  if (!file) return null;
  const p = place(el.box, 60);
  const shape = String(el.shape || "round");
  const h = p.height ?? (shape === "circle" ? p.width : p.width * 1.25);
  const at = pct(el.at, 0, 30, 0.2) * 30 * k;
  const t = useT(at, 30);
  const zoom = interpolate(f, [0, frames], [1.04, 1.14], clamp);
  const radius = shape === "circle" ? "50%" : shape === "arch" ? `${p.width / 2}px ${p.width / 2}px 18px 18px` : shape === "rect" ? 0 : 26;
  const polaroid = shape === "polaroid";
  return (
    <div
      style={{
        position: "absolute",
        left: p.left,
        top: p.top,
        width: p.width,
        height: polaroid ? h + 90 : h,
        ...anchorStyle(p.anchor),
        rotate: `${pct(el.tilt, -10, 10, 0)}deg`,
        background: polaroid ? "#fff" : undefined,
        padding: polaroid ? "22px 22px 90px" : undefined,
        borderRadius: polaroid ? 6 : radius,
        boxShadow: polaroid || el.shadow ? "0 24px 60px rgba(0,0,0,0.28)" : undefined,
        overflow: "hidden",
        ...enter(String(el.anim || "rise"), t),
      }}
    >
      <div style={{ width: "100%", height: polaroid ? h - 22 : "100%", overflow: "hidden", borderRadius: polaroid ? 0 : radius }}>
        <Img src={staticFile(`photos/${file}`)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: `${zoom}` }} />
      </div>
      {polaroid && el.caption ? <div style={{ position: "absolute", left: 0, right: 0, bottom: 22, textAlign: "center", fontFamily: hand, fontWeight: 700, fontSize: 46, color: C.navy }}>{String(el.caption)}</div> : null}
    </div>
  );
};

/** One line, as big as fits (40px at most, 26px at least). */
const buttonSize = (el: El, width: number) => {
  const w = wordWidth(String(el.text || "").replace(/\s+/g, "\u00a0"), FONTS["sans-bold"]);
  return Math.max(26, Math.min(40, Math.floor(((width - 92) * 100) / Math.max(1, w))));
};

const ButtonEl: React.FC<{ el: El; ctx: Ctx; top?: number }> = ({ el, ctx, top }) => {
  const { k } = useStyle();
  const p = place(el.box, 70);
  const at = pct(el.at, 0, 30, 1) * 30 * k;
  const t = useT(at, 24);
  const behind = ctx.bgAt(p.left + p.width / 2, p.top);
  const bg = colour(el.color || "accent", ctx.tone, C.berry, lum(behind) < 0.25);
  const fg = readable(lum(bg) < 0.3 ? C.cream : C.navy, bg, 3);
  return (
    <div style={{ position: "absolute", left: p.left, top: top ?? p.top, ...(top == null ? anchorStyle(p.anchor) : {}), width: p.width, display: "flex", justifyContent: el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start" }}>
      <div style={{ background: bg, color: fg, fontFamily: sans, fontWeight: 700, fontSize: buttonSize(el, p.width), whiteSpace: "nowrap", padding: "26px 46px", borderRadius: 999, boxShadow: "0 14px 40px rgba(0,0,0,0.22)", opacity: t, scale: `${0.92 + 0.08 * t}` }}>{String(el.text || "")}</div>
    </div>
  );
};

/** A number that counts up to its value (stats from the library only). */
const CounterEl: React.FC<{ el: El; ctx: Ctx }> = ({ el, ctx }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const p = place(el.box, 100);
  const raw = String(el.value ?? "");
  const m = /^([^0-9-]*)(-?[0-9][0-9,]*\.?[0-9]*)(.*)$/.exec(raw);
  const at = pct(el.at, 0, 30, 0.3) * 30 * k;
  const t = interpolate(f, [at, at + 50 * k], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  let shown = raw;
  if (m) {
    const n = Number(m[2].replace(/,/g, ""));
    const dec = (m[2].split(".")[1] || "").length;
    const v = (n * t).toFixed(dec);
    shown = `${m[1]}${m[2].includes(",") ? Number(v).toLocaleString("en-GB", { minimumFractionDigits: dec }) : v}${m[3]}`;
  }
  const font = FONTS[(el.font as FontKey) in FONTS ? (el.font as FontKey) : "heavy"];
  const size = fit(raw, font, Number.isFinite(Number(el.size)) ? Number(el.size) : SIZES[String(el.size)] || 220, p.width, 1).size;
  const behind = ctx.bgAt(p.left + p.width / 2, p.top);
  const col = readable(colour(el.color || "accent", ctx.tone, C.berry, lum(behind) < 0.25), behind);
  return (
    <div style={{ position: "absolute", left: p.left, top: p.top, width: p.width, ...anchorStyle(p.anchor), fontFamily: font.family, fontWeight: font.weight as any, fontSize: size, lineHeight: 1, color: col, fontVariantNumeric: "tabular-nums", textAlign: (el.align || "left") as any, opacity: interpolate(t, [0, 0.15], [0, 1], clamp) }}>
      {shown}
      {el.unit ? <span style={{ fontFamily: serifItalic, fontStyle: "italic", fontWeight: 500, fontSize: size * 0.38, marginLeft: 16 }}>{String(el.unit)}</span> : null}
    </div>
  );
};

/** Her logo (if uploaded), on a white card where the background is dark. */
const LogoEl: React.FC<{ el: El; ctx: Ctx }> = ({ el, ctx }) => {
  const { k } = useStyle();
  const p = place(el.box, 60);
  const t = useT(pct(el.at, 0, 30, 0.3) * 30 * k, 26);
  if (!getLogo()) return null;
  const dark = lum(ctx.bgAt(p.left + p.width / 2, p.top)) < 0.25;
  return (
    <div style={{ position: "absolute", left: p.left, top: p.top, width: p.width, ...anchorStyle(p.anchor), display: "flex", justifyContent: el.align === "left" ? "flex-start" : "center", ...enter("rise", t) }}>
      <Logo height={pct(el.height, 60, 260, 170)} onDark={dark} maxWidth={p.width} />
    </div>
  );
};

/* ---------------- background ---------------- */

const REGIONS: Record<string, { left: number; top: number; width: number; height: number }> = {
  full: { left: 0, top: 0, width: W, height: H },
  top: { left: 0, top: 0, width: W, height: H * 0.55 },
  bottom: { left: 0, top: H * 0.45, width: W, height: H * 0.55 },
  left: { left: 0, top: 0, width: W * 0.55, height: H },
  right: { left: W * 0.45, top: 0, width: W * 0.55, height: H },
  frame: { left: 70, top: 300, width: W - 220, height: 900 },
};

const Background: React.FC<{ bg: El; tone: string; len: number; i: number }> = ({ bg, tone, len, i }) => {
  const f = useCurrentFrame();
  const kind = String(bg.kind || "color");
  const base = colour(bg.color, tone, C.navy);
  const media = (kind === "photo" && bg.file) || (kind === "clip" && bg.file);
  const region = REGIONS[String(bg.region || "full")] || REGIONS.full;
  const dim = pct(bg.dim, 0, 0.8, 0.35);
  const grad = kind === "gradient" ? `linear-gradient(${pct(bg.angle, 0, 360, 160)}deg, ${colour(bg.from, tone, C.navy2)}, ${colour(bg.to, tone, C.navyDeep)})` : undefined;
  const glow = interpolate(f, [0, len], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: base, backgroundImage: grad }}>
      {kind === "color" || kind === "gradient" ? (
        // a soft moving light so solid colours never look flat
        <AbsoluteFill style={{ background: `radial-gradient(circle at ${30 + glow * 40}% ${25 + glow * 10}%, rgba(255,255,255,${lum(base) < 0.25 ? 0.07 : 0.35}) 0%, transparent 55%)` }} />
      ) : null}
      {media ? (
        <div style={{ position: "absolute", ...region, overflow: "hidden", borderRadius: bg.region === "frame" ? 30 : 0 }}>
          {kind === "clip" ? <ClipBg clip={String(bg.file)} len={len} dark={dim} /> : <DriftPhoto file={String(bg.file)} len={len} dir={i % 2 ? -1 : 1} dark={dim} />}
        </div>
      ) : null}
      {bg.overlay === "fade-bottom" ? <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 35%, rgba(17,26,46,0.88) 85%)" }} /> : null}
      {bg.overlay === "fade-top" ? <AbsoluteFill style={{ background: "linear-gradient(0deg, transparent 40%, rgba(17,26,46,0.85) 88%)" }} /> : null}
      {bg.overlay === "vignette" ? <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 60% at 50% 50%, transparent 45%, rgba(0,0,0,0.5) 100%)" }} /> : null}
    </AbsoluteFill>
  );
};

/** What colour is (roughly) behind a point, so text can be kept readable. */
const bgSampler = (bg: El, tone: string) => (x: number, y: number) => {
  const base = colour(bg.color, tone, C.navy);
  const kind = String(bg.kind || "color");
  if (kind === "gradient") return colour(bg.to, tone, C.navyDeep);
  if (!((kind === "photo" || kind === "clip") && bg.file)) return base;
  const r = REGIONS[String(bg.region || "full")] || REGIONS.full;
  const inside = x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height;
  const overlayDark = bg.overlay === "fade-bottom" ? y > H * 0.5 : bg.overlay === "fade-top" ? y < H * 0.45 : false;
  return inside || overlayDark ? C.navyDeep : base;
};

/* ---------------- the scene ---------------- */

export const FreeScene: React.FC<{ s: any; i: number; len: number }> = ({ s, i, len }) => {
  const { tone } = useStyle();
  const bg = (s.bg && typeof s.bg === "object" ? s.bg : { kind: "color", color: "navy" }) as El;
  const ctx: Ctx = { tone: tone || "rose", bgAt: bgSampler(bg, tone || "rose"), frames: len };
  const els: El[] = Array.isArray(s.elements) ? s.elements.slice(0, 10) : [];
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  const blocks = new Map<number, Block>();
  const buttonTops = new Map<number, number>();
  const LIMIT = SAFE.y + SAFE.h + 40;
  els.forEach((el, j) => {
    if (el.kind !== "text" && el.kind !== "button") return;
    let b: { left: number; width: number; top: number; height: number; size: number };
    let m: Block | null = null;
    if (el.kind === "text") {
      m = measureBlock(el);
      b = { left: m.p.left, width: m.p.width, top: m.top, height: m.height, size: m.size };
    } else {
      const p = place(el.box, 70);
      const h = buttonSize(el, p.width) * 1.2 + 52;
      b = { left: p.left, width: p.width, top: p.anchor === "center" ? p.top - h / 2 : p.anchor === "bottom" ? p.top - h : p.top, height: h, size: 40 };
    }
    for (const q of placed) {
      const overlapX = Math.min(b.left + b.width, q.right) - Math.max(b.left, q.left);
      const overlapY = Math.min(b.top + b.height, q.bottom) - Math.max(b.top, q.top);
      if (overlapX > Math.min(b.width, q.right - q.left) * 0.2 && overlapY > 0) b.top = q.bottom + Math.max(18, b.size * 0.35);
    }
    if (m && b.top + b.height > LIMIT) {
      const lines = Math.max(1, Math.floor((LIMIT - b.top) / (m.size * m.font.lh)));
      m = measureBlock(el, b.top, Math.min(lines, m.lines.length));
      b.height = m.height;
    }
    if (m) blocks.set(j, { ...m, top: b.top });
    else buttonTops.set(j, b.top);
    placed.push({ left: b.left, right: b.left + b.width, top: b.top, bottom: b.top + b.height });
  });
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Background bg={bg} tone={ctx.tone} len={len} i={i} />
      {els.map((el, j) => {
        const key = `${i}-${j}`;
        if (el.kind === "text") return <TextEl key={key} el={el} ctx={ctx} m={blocks.get(j) as Block} />;
        if (el.kind === "shape") return <ShapeEl key={key} el={el} ctx={ctx} />;
        if (el.kind === "image") return <ImageEl key={key} el={el} ctx={ctx} frames={len} />;
        if (el.kind === "button") return <ButtonEl key={key} el={el} ctx={ctx} top={buttonTops.get(j)} />;
        if (el.kind === "counter") return <CounterEl key={key} el={el} ctx={ctx} />;
        if (el.kind === "logo") return <LogoEl key={key} el={el} ctx={ctx} />;
        return null;
      })}
    </AbsoluteFill>
  );
};

/** Seconds of reading time a layout scene needs (used when Claude's duration is too short). */
export const layoutSeconds = (s: any) => {
  const words = (Array.isArray(s?.elements) ? s.elements : [])
    .filter((e: El) => e && (e.kind === "text" || e.kind === "button"))
    .reduce((n: number, e: El) => n + String(e.text || "").split(/\s+/).filter(Boolean).length, 0);
  const need = 1.4 + words * 0.3;
  const asked = Number(s?.duration) || 0;
  return Math.max(2.5, Math.min(8, Math.max(asked, need)));
};

/* ---------------- scenes the engine makes itself ---------------- */

/** The end card for Free reels, in the same spirit: brand name (or logo), her line, the handle. */
export const freeOutro = (line?: string, i = 0) => ({
  type: "layout",
  bg: { kind: "gradient", from: "midnight", to: "ink", angle: 170 },
  elements: [
    { kind: "shape", shape: "glow", color: "accent", box: { x: 20, y: 22, w: 60 }, opacity: 0.5 },
    { kind: "shape", shape: "heart", color: "accent", box: { x: 42, y: 26, w: 16 }, anim: "draw", at: 0.1 },
    getLogo()
      ? { kind: "logo", box: { x: 0, y: 44, w: 100 }, at: 0.6 }
      : { kind: "text", text: "Sparked Connection", font: "serif", size: "xl", align: "center", color: "cream", box: { x: 0, y: 44, w: 100 }, anim: "lines", at: 0.6 },
    { kind: "text", text: line || "Personal matchmaking in London", font: "sans", size: "s", align: "center", color: "cream", box: { x: 5, y: 62, w: 90 }, anim: "fade", at: 1.2 },
    { kind: "text", text: "@sparked_connection", font: "label", size: "xs", align: "center", color: "accent", box: { x: 0, y: 70, w: 100 }, anim: "fade", at: 1.6 },
  ],
  duration: 3.6,
  transition: "fade",
  _i: i,
});

/** A ready-made scene shown in the Free design (e.g. after switching design): its words as a simple layout. */
export const toLayout = (s: any, i = 0) => {
  if (s?.type === "layout") return s;
  if (s?.type === "outro") return freeOutro(s.line, i);
  const c: any = toContent(s);
  const head = c.head || c.top || c.lead || c.value || "";
  const accent = c.accent || c.bottom || c.unit || "";
  const left = i % 2 === 0;
  return {
    type: "layout",
    bg: s.clip ? { kind: "clip", file: s.clip, dim: 0.5, overlay: "fade-bottom" } : s.photo ? { kind: "photo", file: s.photo, dim: 0.45, overlay: "fade-bottom" } : { kind: "color", color: left ? "navy" : "cream" },
    elements: [
      c.kicker ? { kind: "text", text: c.kicker, font: "label", size: "xs", color: "accent", box: { x: 0, y: 40, w: 100 }, align: left ? "left" : "center", anim: "fade" } : null,
      { kind: "text", text: head, font: left ? "serif" : "heavy", size: "xl", box: { x: 0, y: 46, w: 100 }, align: left ? "left" : "center", anim: "lines", at: 0.3 },
      accent ? { kind: "text", text: accent, font: "serif-italic", size: "l", color: "accent", box: { x: 0, y: 70, w: 100 }, align: left ? "left" : "center", anim: "rise", at: 1.1 } : null,
    ].filter(Boolean),
    transition: s.transition,
  };
};
