import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { loadFont as loadPlayfair } from "@remotion/google-fonts/PlayfairDisplay";
import { ACC, ACC2, C, HANDLE, sans } from "../brand";
import { getLogo, Logo } from "../logo";
import { clamp, useStyle } from "../reels";
import { Content, toContent } from "./common";

/*
 * "Editorial": every scene is a page of a printed magazine. Warm paper, a masthead, page numbers,
 * hairline rules, a high-contrast serif (Playfair Display), photos in white frames with captions,
 * roman numerals. Calm and confident, turned like pages.
 */

const play = loadPlayfair("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
const playItalic = loadPlayfair("italic", { weights: ["400", "500", "600"], subsets: ["latin"] }).fontFamily;
export const editorialFontsReady = () => Promise.resolve();

const PAPER = "#F4EEE5";
const INK = C.navy;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

const smallCaps: React.CSSProperties = { fontFamily: sans, fontWeight: 600, fontSize: 24, letterSpacing: "0.32em", textTransform: "uppercase" };

/** Slides a line up from behind a mask. */
const Rise: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const t = interpolate(f, [at * k, (at + 26) * k], [0, 1], { ...clamp, easing: ease });
  return (
    <div style={{ overflow: "hidden", paddingBottom: 16, marginBottom: -10, ...style }}>
      <div style={{ translate: `0 ${(1 - t) * 110}%`, opacity: Math.min(1, t * 1.4) }}>{children}</div>
    </div>
  );
};

const Rule: React.FC<{ at: number; width?: number | string; color?: string; style?: React.CSSProperties }> = ({ at, width = "100%", color = INK, style }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const t = interpolate(f, [at * k, (at + 30) * k], [0, 1], { ...clamp, easing: ease });
  return (
    <div style={{ width, ...style }}>
      <div style={{ height: 2, width: `${t * 100}%`, background: color, opacity: 0.8 }} />
    </div>
  );
};

/* ---------- page ---------- */

const Page: React.FC<{ n: number; children: React.ReactNode }> = ({ n, children }) => (
  <AbsoluteFill style={{ backgroundColor: PAPER }}>
    {/* paper fibre */}
    <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.35, mixBlendMode: "multiply" }}>
      <filter id="paper">
        <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves={3} seed={4} />
        <feColorMatrix type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.48  0 0 0 0 0.40  0 0 0 0.22 0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#paper)" />
    </svg>
    {/* masthead */}
    <div style={{ position: "absolute", top: 140, left: 90, right: 90, display: "flex", alignItems: "center", gap: 26 }}>
      <div style={{ flex: 1, height: 2, background: INK, opacity: 0.7 }} />
      <div style={{ fontFamily: play, fontWeight: 700, fontSize: 40, letterSpacing: "0.3em", color: INK, paddingLeft: "0.3em" }}>SPARKED</div>
      <div style={{ flex: 1, height: 2, background: INK, opacity: 0.7 }} />
    </div>
    <div style={{ position: "absolute", top: 200, left: 0, right: 0, textAlign: "center", ...smallCaps, fontSize: 18, color: INK, opacity: 0.6 }}>The love issue · London</div>
    {/* folio */}
    <div style={{ position: "absolute", bottom: 420, left: 90, right: 150, display: "flex", justifyContent: "space-between", ...smallCaps, fontSize: 18, color: INK, opacity: 0.55 }}>
      <span>{String(n).padStart(2, "0")}</span>
      <span>Sparked Connection</span>
    </div>
    <AbsoluteFill style={{ padding: "290px 150px 480px 90px", justifyContent: "center" }}>{children}</AbsoluteFill>
  </AbsoluteFill>
);

const Framed: React.FC<{ photo: string; caption?: string; at: number; height?: number }> = ({ photo, caption, at, height = 640 }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const t = interpolate(f, [at * k, (at + 34) * k], [0, 1], { ...clamp, easing: ease });
  return (
    <div style={{ marginBottom: 40 }}>
      <div style={{ background: "#fff", padding: 16, boxShadow: "0 18px 40px rgba(28,43,74,0.18)", opacity: t, translate: `0 ${(1 - t) * 30}px` }}>
        <div style={{ height, overflow: "hidden" }}>
          <Img src={staticFile(`photos/${photo}`)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: `${1.08 - t * 0.06}` }} />
        </div>
      </div>
      {caption ? <div style={{ fontFamily: playItalic, fontStyle: "italic", fontSize: 30, color: INK, opacity: 0.75 * t, marginTop: 16 }}>Fig. — {caption}</div> : null}
    </div>
  );
};

const size = (t: string, base: number, comfy: number) => Math.round(base * Math.min(1, Math.sqrt(comfy / Math.max(1, t.length))));

/* ---------- scenes ---------- */

const Statement: React.FC<{ c: Extract<Content, { kind: "statement" }> }> = ({ c }) => {
  const photo = c.photo;
  if (c.quote) {
    return (
      <>
        <Rise at={0}>
          <div style={{ fontFamily: play, fontSize: 300, lineHeight: 0.8, height: 170, color: ACC }}>“</div>
        </Rise>
        <Rise at={10}>
          <div style={{ fontFamily: playItalic, fontStyle: "italic", fontWeight: 500, fontSize: size(c.head, 86, 34), lineHeight: 1.12, color: INK }}>{c.head}</div>
        </Rise>
        {c.accent ? (
          <Rise at={30} style={{ marginTop: 22 }}>
            <div style={{ fontFamily: play, fontWeight: 600, fontSize: size(c.accent, 70, 26), lineHeight: 1.12, color: ACC }}>{c.accent}</div>
          </Rise>
        ) : null}
        <Rule at={48} width={160} color={ACC} style={{ marginTop: 40 }} />
        <Rise at={56} style={{ marginTop: 18 }}>
          <div style={{ ...smallCaps, color: INK }}>Anna Lewandowska</div>
        </Rise>
      </>
    );
  }
  return (
    <>
      {photo ? <Framed photo={photo} caption={c.kicker} at={0} height={c.head.length > 60 ? 520 : 620} /> : null}
      {!photo && c.kicker ? (
        <Rise at={0} style={{ marginBottom: 24 }}>
          <div style={{ ...smallCaps, color: ACC }}>{c.kicker}</div>
        </Rise>
      ) : null}
      {!photo ? <Rule at={4} style={{ marginBottom: 34 }} /> : null}
      <Rise at={photo ? 18 : 10}>
        <div style={{ fontFamily: play, fontWeight: 600, fontSize: size(c.head, photo ? 72 : c.hook ? 116 : 100, 26), lineHeight: 1.06, letterSpacing: "-0.01em", color: INK }}>{c.head}</div>
      </Rise>
      {c.accent ? (
        <Rise at={photo ? 34 : 28} style={{ marginTop: 16 }}>
          <div style={{ fontFamily: playItalic, fontStyle: "italic", fontWeight: 500, fontSize: size(c.accent, photo ? 64 : 88, 22), lineHeight: 1.08, color: ACC }}>{c.accent}</div>
        </Rise>
      ) : null}
      {c.button ? (
        <Rise at={50} style={{ marginTop: 46 }}>
          <div style={{ ...smallCaps, fontSize: 26, color: INK, borderTop: `2px solid ${INK}`, borderBottom: `2px solid ${INK}`, padding: "18px 0", width: "fit-content" }}>{c.button} →</div>
        </Rise>
      ) : null}
    </>
  );
};

const List: React.FC<{ c: Extract<Content, { kind: "list" }> }> = ({ c }) => (
  <>
    <Rise at={0}>
      <div style={{ fontFamily: play, fontWeight: 600, fontSize: size(c.head, 84, 24), lineHeight: 1.06, color: INK }}>{c.head}</div>
    </Rise>
    <Rule at={10} style={{ margin: "34px 0 10px" }} />
    {c.items.map((it, i) => (
      <div key={i}>
        <div style={{ display: "flex", gap: 30, alignItems: "baseline", padding: "24px 0" }}>
          <Rise at={24 + i * 40} style={{ flex: "none", width: 90 }}>
            <div style={{ fontFamily: playItalic, fontStyle: "italic", fontSize: 60, color: ACC }}>{ROMAN[i]}.</div>
          </Rise>
          <Rise at={28 + i * 40}>
            <div style={{ fontFamily: play, fontSize: size(it, 50, 30), lineHeight: 1.2, color: INK }}>{it}</div>
          </Rise>
        </div>
        <Rule at={40 + i * 40} color={INK} />
      </div>
    ))}
  </>
);

const Pair: React.FC<{ c: Extract<Content, { kind: "pair" }> }> = ({ c }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const strike = interpolate(f, [55 * k, 80 * k], [0, 1], { ...clamp, easing: ease });
  return (
    <>
      <Rise at={0}>
        <div style={{ ...smallCaps, color: INK, opacity: 0.7 }}>{c.topLabel}</div>
      </Rise>
      <div style={{ position: "relative", marginTop: 18 }}>
        <Rise at={8}>
          <div style={{ fontFamily: play, fontSize: size(c.top, 62, 34), lineHeight: 1.15, color: INK, opacity: 1 - strike * 0.45 }}>{c.top}</div>
        </Rise>
        <div style={{ position: "absolute", left: 0, top: "48%", height: 4, width: `${strike * 100}%`, background: ACC }} />
      </div>
      <Rule at={84} style={{ margin: "50px 0 40px" }} />
      <Rise at={96}>
        <div style={{ ...smallCaps, color: ACC }}>{c.bottomLabel}</div>
      </Rise>
      <Rise at={104} style={{ marginTop: 18 }}>
        <div style={{ fontFamily: playItalic, fontStyle: "italic", fontWeight: 500, fontSize: size(c.bottom, 80, 30), lineHeight: 1.1, color: INK }}>{c.bottom}</div>
      </Rise>
    </>
  );
};

const Stat: React.FC<{ c: Extract<Content, { kind: "stat" }> }> = ({ c }) => (
  <>
    <Rise at={0}>
      <div style={{ ...smallCaps, color: ACC, lineHeight: 1.6 }}>{c.lead}</div>
    </Rise>
    <Rule at={8} style={{ margin: "26px 0 10px" }} />
    <Rise at={18}>
      <div style={{ fontFamily: play, fontWeight: 500, fontSize: size(c.value, 330, 4), lineHeight: 1, letterSpacing: "-0.03em", color: INK, fontVariantNumeric: "oldstyle-nums" }}>{c.value}</div>
    </Rise>
    {c.unit ? (
      <Rise at={34}>
        <div style={{ fontFamily: playItalic, fontStyle: "italic", fontSize: 90, color: ACC, marginTop: -10 }}>{c.unit}</div>
      </Rise>
    ) : null}
    <Rule at={44} style={{ margin: "30px 0 26px" }} />
    {c.label ? (
      <Rise at={54}>
        <div style={{ fontFamily: playItalic, fontStyle: "italic", fontSize: 44, lineHeight: 1.3, color: INK }}>{c.label}</div>
      </Rise>
    ) : null}
  </>
);

const Rows: React.FC<{ c: Extract<Content, { kind: "rows" }> }> = ({ c }) => {
  const max = Math.max(...c.rows.map((r) => Number(String(r.value).replace(/,/g, "")) || 0), 1);
  const f = useCurrentFrame();
  const { k } = useStyle();
  return (
    <>
      <Rise at={0}>
        <div style={{ fontFamily: play, fontWeight: 600, fontSize: size(c.head, 80, 26), lineHeight: 1.08, color: INK }}>{c.head}</div>
      </Rise>
      <Rule at={10} style={{ margin: "34px 0 20px" }} />
      {c.rows.map((r, i) => {
        const v = Number(String(r.value).replace(/,/g, "")) || 0;
        const t = interpolate(f, [(30 + i * 22) * k, (70 + i * 22) * k], [0, 1], { ...clamp, easing: ease });
        const hi = i === c.rows.length - 1;
        return (
          <div key={i} style={{ padding: "26px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <Rise at={24 + i * 22}>
                <div style={{ ...smallCaps, fontSize: 24, color: hi ? ACC : INK }}>{r.label}</div>
              </Rise>
              <Rise at={28 + i * 22}>
                <div style={{ fontFamily: play, fontWeight: 600, fontSize: hi ? 96 : 76, color: hi ? ACC : INK, fontVariantNumeric: "oldstyle-nums" }}>
                  {r.value}
                  {c.unit ? <span style={{ fontFamily: playItalic, fontStyle: "italic", fontWeight: 400, fontSize: 40, marginLeft: 10 }}>{c.unit}</span> : null}
                </div>
              </Rise>
            </div>
            <div style={{ height: 6, marginTop: 12, width: `${(v / max) * 100 * t}%`, background: hi ? ACC : INK, opacity: hi ? 1 : 0.55 }} />
          </div>
        );
      })}
    </>
  );
};

const Outro: React.FC<{ line?: string }> = ({ line }) => (
  <AbsoluteFill style={{ backgroundColor: PAPER, justifyContent: "center", alignItems: "center", gap: 26, padding: "0 120px", textAlign: "center" }}>
    <Rule at={0} width={260} color={ACC} />
    <Rise at={8}>
      {getLogo() ? <Logo height={200} /> : <div style={{ fontFamily: play, fontWeight: 700, fontSize: 84, color: INK, lineHeight: 1.05 }}>Sparked Connection</div>}
    </Rise>
    <Rise at={20}>
      <div style={{ fontFamily: playItalic, fontStyle: "italic", fontSize: 46, color: INK, opacity: 0.8 }}>{line || "Personal matchmaking in London"}</div>
    </Rise>
    <Rise at={32}>
      <div style={{ ...smallCaps, color: ACC }}>{HANDLE}</div>
    </Rise>
    <Rule at={40} width={260} color={ACC} />
  </AbsoluteFill>
);

export const EditorialScene: React.FC<{ s: any; i: number }> = ({ s, i }) => {
  const c = toContent(s);
  if (c.kind === "outro") return <Outro line={c.line} />;
  return (
    <Page n={i + 1}>
      {c.kind === "statement" ? <Statement c={c} /> : c.kind === "list" ? <List c={c} /> : c.kind === "pair" ? <Pair c={c} /> : c.kind === "stat" ? <Stat c={c} /> : <Rows c={c} />}
    </Page>
  );
};
