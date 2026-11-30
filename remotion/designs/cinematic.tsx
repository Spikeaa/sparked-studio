import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { loadFont as loadInstrument } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { C, GLOW, HANDLE } from "../brand";
import { getLogo, Logo } from "../logo";
import { clamp, DriftPhoto, useStyle } from "../reels";
import { ClipBg } from "../premium";
import { Content, toContent } from "./common";

/*
 * "Cinematic": the reel plays like a short film. Full-screen footage behind every scene,
 * black letterbox bars, small subtitles, film-title serif (Instrument Serif), slow dissolves,
 * heavier grain. Few words, lots of feeling.
 */

const title = loadInstrument("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily;
const titleItalic = loadInstrument("italic", { weights: ["400"], subsets: ["latin"] }).fontFamily;
const thin = loadInter("normal", { weights: ["200", "300", "500"], subsets: ["latin"] }).fontFamily;

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);
export const BAR = 270; // letterbox bar height

const shadow = "0 2px 18px rgba(0,0,0,0.55)";

/** Slow film-title reveal: fades up from a soft blur while the letters settle. */
const Reveal: React.FC<{ at: number; out?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, out, children, style }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const t = interpolate(f, [at * k, (at + 34) * k], [0, 1], { ...clamp, easing: ease });
  const o = out != null ? interpolate(f, [out * k, (out + 16) * k], [1, 0], clamp) : 1;
  return (
    <div style={{ opacity: t * o, filter: `blur(${(1 - t) * 8}px)`, letterSpacing: `${(1 - t) * 0.08}em`, ...style }}>
      {children}
    </div>
  );
};

const Subtitle: React.FC<{ at: number; out?: number; children: React.ReactNode; big?: boolean }> = ({ at, out, children, big }) => (
  <Reveal at={at} out={out} style={{ position: "absolute", left: 120, right: 150, bottom: BAR + 110, textAlign: "center" }}>
    <span style={{ fontFamily: thin, fontWeight: 500, fontSize: big ? 50 : 44, lineHeight: 1.35, color: "#fff", textShadow: shadow }}>{children}</span>
  </Reveal>
);

const Kicker: React.FC<{ at: number; out?: number; children: React.ReactNode }> = ({ at, out, children }) => (
  <Reveal at={at} out={out} style={{ position: "absolute", top: BAR + 70, left: 90, right: 150, textAlign: "center" }}>
    <span style={{ fontFamily: thin, fontWeight: 500, fontSize: 24, letterSpacing: "0.5em", textTransform: "uppercase", color: "#fff", opacity: 0.85, textShadow: shadow }}>{children}</span>
  </Reveal>
);

const fitTitle = (t: string, base: number) => Math.round(base * Math.min(1, Math.sqrt(22 / Math.max(1, t.length))));

const Centre: React.FC<{ children: React.ReactNode; y?: string }> = ({ children, y = "50%" }) => (
  <div style={{ position: "absolute", left: 90, right: 150, top: y, translate: "0 -50%", textAlign: "center" }}>{children}</div>
);

/* ---------- background ---------- */

export const CineBg: React.FC<{ clip?: string; photo?: string; len: number; i: number }> = ({ clip, photo, len, i }) => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    {clip ? <ClipBg clip={clip} len={len} dark={0.42} /> : photo ? <DriftPhoto file={photo} len={len} dir={i % 2 ? -1 : 1} dark={0.5} /> : (
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, ${C.navy2} 0%, #05070D 70%)` }} />
    )}
  </AbsoluteFill>
);

/** Black bars that close in at the start of the reel and stay. */
export const Letterbox: React.FC = () => {
  const f = useCurrentFrame();
  const h = interpolate(f, [0, 24], [0, BAR], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: h, background: "#000" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: h, background: "#000" }} />
    </AbsoluteFill>
  );
};

/** Heavier grain and vignette than the other designs. */
export const CineFinish: React.FC = () => {
  const f = useCurrentFrame();
  const seed = f % 24;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.16, mixBlendMode: "overlay" }}>
        <filter id={`cg${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#cg${seed})`} />
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 60% at 50% 50%, transparent 50%, rgba(0,0,0,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};

/* ---------- scenes ---------- */

const Statement: React.FC<{ c: Extract<Content, { kind: "statement" }> }> = ({ c }) => (
  <>
    {c.kicker ? <Kicker at={4}>{c.kicker}</Kicker> : null}
    <Centre y={c.accent || c.button ? "46%" : "50%"}>
      <Reveal at={8}>
        <div style={{ fontFamily: c.quote ? titleItalic : title, fontStyle: c.quote ? "italic" : "normal", fontSize: fitTitle(c.head, c.hook ? 124 : 108), lineHeight: 1.05, color: "#fff", textShadow: shadow }}>
          {c.quote ? `“${c.head}”` : c.head}
        </div>
      </Reveal>
    </Centre>
    {c.accent ? <Subtitle at={40} big>{c.accent}</Subtitle> : c.button ? <Subtitle at={40}>{c.button}</Subtitle> : null}
  </>
);

const List: React.FC<{ c: Extract<Content, { kind: "list" }>; len: number }> = ({ c, len }) => {
  const { k } = useStyle();
  const each = (len / k - 30) / Math.max(1, c.items.length);
  return (
    <>
      <Kicker at={4}>{c.head}</Kicker>
      {c.items.map((it, i) => {
        const at = 20 + i * each;
        const last = i === c.items.length - 1;
        return (
          <React.Fragment key={i}>
            <Centre y="47%">
              <Reveal at={at} out={last ? undefined : at + each - 14}>
                <div style={{ fontFamily: thin, fontWeight: 200, fontSize: 150, color: "#fff", lineHeight: 1, textShadow: shadow }}>{i + 1}</div>
                <div style={{ fontFamily: title, fontSize: fitTitle(it, 84), lineHeight: 1.1, color: "#fff", textShadow: shadow, marginTop: 20 }}>{it}</div>
              </Reveal>
            </Centre>
          </React.Fragment>
        );
      })}
    </>
  );
};

const Pair: React.FC<{ c: Extract<Content, { kind: "pair" }> }> = ({ c }) => (
  <>
    <Kicker at={4} out={74}>{c.topLabel}</Kicker>
    <Centre y="46%">
      <Reveal at={10} out={74}>
        <div style={{ fontFamily: title, fontSize: fitTitle(c.top, 90), lineHeight: 1.1, color: "#fff", opacity: 0.85, textShadow: shadow }}>{c.top}</div>
      </Reveal>
    </Centre>
    <Centre y="46%">
      <Reveal at={92}>
        <div style={{ fontFamily: thin, fontWeight: 500, fontSize: 24, letterSpacing: "0.5em", textTransform: "uppercase", color: GLOW, marginBottom: 26, textShadow: shadow }}>{c.bottomLabel}</div>
        <div style={{ fontFamily: titleItalic, fontStyle: "italic", fontSize: fitTitle(c.bottom, 104), lineHeight: 1.05, color: "#fff", textShadow: shadow }}>{c.bottom}</div>
      </Reveal>
    </Centre>
  </>
);

const Stat: React.FC<{ c: Extract<Content, { kind: "stat" }> }> = ({ c }) => (
  <>
    <Kicker at={4}>{c.lead}</Kicker>
    <Centre y="46%">
      <Reveal at={16}>
        <div style={{ fontFamily: thin, fontWeight: 200, fontSize: Math.min(280, Math.round(1100 / Math.max(3, c.value.length))), lineHeight: 1, color: "#fff", letterSpacing: "-0.03em", textShadow: shadow }}>{c.value}</div>
        {c.unit ? <div style={{ fontFamily: titleItalic, fontStyle: "italic", fontSize: 84, color: GLOW, marginTop: 6, textShadow: shadow }}>{c.unit}</div> : null}
      </Reveal>
    </Centre>
    {c.label ? <Subtitle at={60}>{c.label}</Subtitle> : null}
  </>
);

const Rows: React.FC<{ c: Extract<Content, { kind: "rows" }> }> = ({ c }) => (
  <>
    <Kicker at={4}>{c.head}</Kicker>
    <Centre y="48%">
      {c.rows.map((r, i) => {
        const last = i === c.rows.length - 1;
        return (
          <Reveal key={i} at={18 + i * 34} style={{ marginBottom: 40 }}>
            <div style={{ fontFamily: thin, fontWeight: 500, fontSize: 26, letterSpacing: "0.4em", textTransform: "uppercase", color: last ? GLOW : "#fff", opacity: 0.9, textShadow: shadow }}>{r.label}</div>
            <div style={{ fontFamily: thin, fontWeight: 200, fontSize: last ? 190 : 130, lineHeight: 1.05, color: "#fff", textShadow: shadow }}>
              {r.value}
              {c.unit ? <span style={{ fontFamily: titleItalic, fontStyle: "italic", fontWeight: 400, fontSize: last ? 70 : 52, marginLeft: 14, color: last ? GLOW : "#fff" }}>{c.unit}</span> : null}
            </div>
          </Reveal>
        );
      })}
    </Centre>
  </>
);

const Outro: React.FC<{ line?: string }> = ({ line }) => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <Centre y="50%">
      <Reveal at={6}>
        {getLogo() ? <Logo height={190} onDark /> : <div style={{ fontFamily: title, fontSize: 96, color: "#fff", lineHeight: 1 }}>Sparked Connection</div>}
      </Reveal>
      <Reveal at={22} style={{ marginTop: 26 }}>
        <div style={{ fontFamily: thin, fontWeight: 300, fontSize: 36, color: "rgba(255,255,255,0.8)" }}>{line || "Personal matchmaking in London"}</div>
      </Reveal>
      <Reveal at={34} style={{ marginTop: 22 }}>
        <div style={{ fontFamily: thin, fontWeight: 500, fontSize: 26, letterSpacing: "0.4em", color: GLOW }}>{HANDLE.toUpperCase()}</div>
      </Reveal>
    </Centre>
  </AbsoluteFill>
);

export const CinematicScene: React.FC<{ s: any; i: number; len: number }> = ({ s, i, len }) => {
  const c = toContent(s);
  if (c.kind === "outro") return <Outro line={c.line} />;
  // footage or photo straight from the scene, whatever its type
  const clip: string | undefined = s.clip;
  const photo: string | undefined = s.type === "polaroid" || s.type === "photo" || s.photo ? s.photo : undefined;
  return (
    <AbsoluteFill>
      <CineBg clip={clip} photo={photo} len={len} i={i} />
      {c.kind === "statement" ? <Statement c={c} /> : c.kind === "list" ? <List c={c} len={len} /> : c.kind === "pair" ? <Pair c={c} /> : c.kind === "stat" ? <Stat c={c} /> : <Rows c={c} />}
    </AbsoluteFill>
  );
};
