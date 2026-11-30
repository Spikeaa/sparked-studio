import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ACC, ACC2, C, HANDLE, sans } from "../brand";
import { getLogo, Logo } from "../logo";
import { clamp, useStyle } from "../reels";
import { Content, toContent } from "./common";

/*
 * "Notes & texts": the reel looks like Anna's phone. Thoughts are typed into the Notes app;
 * myths, quotes and hooks arrive as text messages with typing dots. Light, native, personal.
 */

const INK = "#1C1C1E";
const GREY = "#8E8E93";
const BUBBLE = "#E9E9EB";
const ease = Easing.bezier(0.16, 1, 0.3, 1);

/* ---------- phone chrome ---------- */

const StatusBar: React.FC = () => (
  <div style={{ position: "absolute", top: 46, left: 90, right: 90, display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: sans, fontWeight: 600, fontSize: 34, color: INK }}>
    <span>19:04</span>
    <svg width={130} height={30} viewBox="0 0 130 30">
      {[0, 1, 2, 3].map((b) => (
        <rect key={b} x={b * 11} y={20 - b * 5} width={7} height={8 + b * 5} rx={2} fill={INK} />
      ))}
      <path d="M58 12 a14 14 0 0 1 22 0 M62 17 a8 8 0 0 1 14 0" stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <circle cx={69} cy={23} r={3} fill={INK} />
      <rect x={90} y={5} width={34} height={20} rx={6} stroke={INK} strokeWidth={2.5} fill="none" opacity={0.5} />
      <rect x={93} y={8} width={24} height={14} rx={3} fill={INK} />
    </svg>
  </div>
);

const NotesChrome: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#FFFFFF" }}>
    <StatusBar />
    <div style={{ position: "absolute", top: 130, left: 70, right: 90, display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: sans, fontSize: 44, color: ACC }}>
      <span style={{ fontWeight: 500 }}>
        <span style={{ fontSize: 56, marginRight: 6 }}>‹</span>Notes
      </span>
      <span style={{ display: "flex", gap: 46, alignItems: "center" }}>
        <svg width={38} height={46} viewBox="0 0 38 46" fill="none" style={{ stroke: ACC }} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 3v26M10 12l9-9 9 9M6 20v22h26V20" />
        </svg>
        <span style={{ fontWeight: 600 }}>Done</span>
      </span>
    </div>
    <div style={{ position: "absolute", top: 248, left: 0, right: 0, textAlign: "center", fontFamily: sans, fontSize: 28, color: GREY }}>Today at 19:04</div>
  </AbsoluteFill>
);

const ChatChrome: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#FFFFFF" }}>
    <StatusBar />
    <div style={{ position: "absolute", top: 120, left: 0, right: 0, height: 170, borderBottom: "2px solid #E5E5EA", background: "#F9F9F9" }}>
      <span style={{ position: "absolute", left: 60, top: 30, fontFamily: sans, fontSize: 64, color: ACC }}>‹</span>
      <div style={{ position: "absolute", left: 0, right: 0, top: 18, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        <div style={{ width: 92, height: 92, borderRadius: "50%", background: `linear-gradient(135deg, ${ACC2}, ${ACC})`, display: "grid", placeItems: "center" }}>
          <svg width={46} height={42} viewBox="-70 -70 140 120">
            <path d="M0 30 C-40 0 -58 -32 -32 -50 C-16 -60 0 -50 0 -36 C0 -50 16 -60 32 -50 C58 -32 40 0 0 30 Z" fill="#fff" />
          </svg>
        </div>
        <span style={{ fontFamily: sans, fontSize: 26, color: INK }}>Anna ›</span>
      </div>
    </div>
  </AbsoluteFill>
);

/* ---------- typing ---------- */

const Cursor: React.FC = () => {
  const f = useCurrentFrame();
  return <span style={{ display: "inline-block", width: 5, height: "1.05em", marginLeft: 3, verticalAlign: "text-bottom", backgroundColor: ACC, opacity: Math.floor(f / 15) % 2 ? 0 : 1 }} />;
};

/** Reveals blocks of text one character at a time, like someone typing. */
const useTyping = (blocks: string[], start: number) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const speed = 1.5 / k; // characters per frame
  let left = Math.max(0, (f - start * k) * speed);
  let active = -1;
  const shown = blocks.map((b, i) => {
    const n = Math.max(0, Math.min(b.length, Math.floor(left)));
    left -= b.length + 6; // a small pause between blocks
    if (n > 0 && active < i) active = i;
    return b.slice(0, n);
  });
  const done = shown.every((s, i) => s.length === blocks[i].length);
  return { shown, active: done ? blocks.length - 1 : Math.max(0, active), done };
};

/** Frame (at calm pace) when typing of the given blocks finishes. */
const typedBy = (blocks: string[], start: number) => start + blocks.reduce((a, b) => a + b.length + 6, 0) / 1.5;

/* ---------- Notes page ---------- */

type Block = { t: string; kind: 'title' | 'body' | 'big' | 'foot' };
const BLOCK_STYLE: Record<Block['kind'], React.CSSProperties> = {
  title: { fontWeight: 700, fontSize: 72, lineHeight: 1.15, marginBottom: 28 },
  body: { fontWeight: 400, fontSize: 56, lineHeight: 1.32, marginBottom: 20 },
  big: { fontWeight: 800, fontSize: 150, lineHeight: 1.05, color: ACC, margin: '10px 0 18px', letterSpacing: '-0.02em' },
  foot: { fontWeight: 700, fontSize: 50, color: ACC, marginTop: 30 },
};

const NotePage: React.FC<{ blocks: Block[]; photo?: string }> = ({ blocks: raw, photo }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const blocks = raw.filter((b) => b.t);
  const { shown, active } = useTyping(blocks.map((b) => b.t), photo ? 24 : 8);
  return (
    <AbsoluteFill>
      <NotesChrome />
      <div style={{ position: 'absolute', top: 320, left: 90, right: 140, fontFamily: sans, color: INK }}>
        {photo ? (
          <Img
            src={staticFile(`photos/${photo}`)}
            style={{
              width: '100%',
              height: 520,
              objectFit: 'cover',
              borderRadius: 26,
              marginBottom: 40,
              opacity: interpolate(f, [4 * k, 16 * k], [0, 1], clamp),
              scale: `${interpolate(f, [4 * k, 22 * k], [0.94, 1], { ...clamp, easing: ease })}`,
            }}
          />
        ) : null}
        {blocks.map((b, i) =>
          shown[i] || i === active ? (
            <div key={i} style={{ ...BLOCK_STYLE[b.kind], ...(b.kind === 'title' && blocks.length === 1 ? { fontSize: 78 } : {}) }}>
              {shown[i]}
              {i === active ? <Cursor /> : null}
            </div>
          ) : null,
        )}
      </div>
    </AbsoluteFill>
  );
};

const Checklist: React.FC<{ title: string; items: string[] }> = ({ title, items }) => {
  const f = useCurrentFrame();
  const { k, fps } = { ...useStyle(), ...useVideoConfig() } as any;
  const blocks = [title, ...items];
  const { shown, active } = useTyping(blocks, 8);
  return (
    <AbsoluteFill>
      <NotesChrome />
      <div style={{ position: "absolute", top: 320, left: 90, right: 140, fontFamily: sans, color: INK }}>
        <div style={{ fontWeight: 700, fontSize: 66, lineHeight: 1.15, marginBottom: 40 }}>
          {shown[0]}
          {active === 0 ? <Cursor /> : null}
        </div>
        {items.map((it, j) => {
          const i = j + 1;
          if (!shown[i] && active !== i) return null;
          const typedAt = typedBy(blocks.slice(0, i + 1), 8) * k;
          const tick = spring({ frame: (f - typedAt - 6 * k) / k, fps, config: { damping: 12 } });
          return (
            <div key={i} style={{ display: "flex", gap: 30, alignItems: "flex-start", marginBottom: 34 }}>
              <div style={{ flex: "none", width: 54, height: 54, marginTop: 6, borderRadius: "50%", border: `3px solid ${tick > 0.05 ? ACC : "#C7C7CC"}`, background: tick > 0.05 ? ACC : "transparent", display: "grid", placeItems: "center" }}>
                <svg width={30} height={30} viewBox="0 0 30 30" style={{ scale: `${tick}` }}>
                  <path d="M6 16 l6 6 l12 -14" stroke="#fff" strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div style={{ fontSize: 52, lineHeight: 1.3, color: tick > 0.5 ? GREY : INK }}>
                {shown[i]}
                {active === i ? <Cursor /> : null}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Messages ---------- */

const Dots: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{ display: "flex", gap: 10, padding: "30px 34px", background: BUBBLE, borderRadius: 44, width: "fit-content" }}>
      {[0, 1, 2].map((d) => (
        <div key={d} style={{ width: 18, height: 18, borderRadius: "50%", background: GREY, opacity: 0.4 + 0.6 * Math.max(0, Math.sin((f - d * 5) / 5)) }} />
      ))}
    </div>
  );
};

type Msg = { text: string; out?: boolean; label?: string; dim?: number };

/** Messages arrive one after another: typing dots, then the bubble pops in. */
const Chat: React.FC<{ msgs: Msg[]; gap?: number; delivered?: boolean }> = ({ msgs, gap = 70, delivered }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { k } = useStyle();
  return (
    <AbsoluteFill>
      <ChatChrome />
      <div style={{ position: "absolute", top: 360, left: 70, right: 150, display: "flex", flexDirection: "column", gap: 18, fontFamily: sans }}>
        {msgs.map((m, i) => {
          const dotsAt = (10 + i * gap) * k;
          const at = dotsAt + 26 * k;
          if (f < dotsAt) return null;
          const pop = spring({ frame: (f - at) / k, fps, config: { damping: 14, mass: 0.7 } });
          const dim = m.dim != null && f > m.dim * k ? interpolate(f, [m.dim * k, (m.dim + 15) * k], [1, 0.45], clamp) : 1;
          return (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: m.out ? "flex-end" : "flex-start", opacity: dim }}>
              {m.label ? <div style={{ alignSelf: "center", fontSize: 26, color: GREY, margin: "18px 0 10px" }}>{m.label}</div> : null}
              {f < at ? (
                <Dots />
              ) : (
                <div
                  style={{
                    maxWidth: 760,
                    padding: "26px 36px",
                    borderRadius: 44,
                    fontSize: 54,
                    lineHeight: 1.25,
                    background: m.out ? `linear-gradient(180deg, ${ACC2}, ${ACC})` : BUBBLE,
                    color: m.out ? "#fff" : INK,
                    scale: `${0.6 + pop * 0.4}`,
                    transformOrigin: m.out ? "right bottom" : "left bottom",
                    opacity: Math.min(1, pop * 2),
                  }}
                >
                  {m.text}
                </div>
              )}
              {delivered && m.out && i === msgs.length - 1 && f > at + 20 * k ? <div style={{ fontSize: 24, color: GREY, marginTop: 8 }}>Delivered</div> : null}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Frames (calm pace) at which each message pops in, for the sound cues. */
export const notesMessageTimes = (s: any): number[] => {
  const c = toContent(s);
  if (c.kind === "statement" && (c.hook || c.quote)) return (c.accent ? [0, 1] : [0]).map((i) => 36 + i * 70);
  if (c.kind === "pair") return [36, 36 + 90];
  return [];
};

/* ---------- end card ---------- */

const NotesOutro: React.FC<{ line?: string }> = ({ line }) => {
  const f = useCurrentFrame();
  const { k } = useStyle();
  const a = (at: number) => interpolate(f, [at * k, (at + 14) * k], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center", gap: 26, fontFamily: sans }}>
      {getLogo() ? (
        <div style={{ opacity: a(0), scale: `${0.9 + a(0) * 0.1}` }}>
          <Logo height={210} />
        </div>
      ) : (
        <>
          <div style={{ width: 150, height: 150, borderRadius: 40, background: `linear-gradient(135deg, ${ACC2}, ${ACC})`, display: "grid", placeItems: "center", opacity: a(0), scale: `${0.8 + a(0) * 0.2}` }}>
            <svg width={80} height={72} viewBox="-70 -70 140 120">
              <path d="M0 30 C-40 0 -58 -32 -32 -50 C-16 -60 0 -50 0 -36 C0 -50 16 -60 32 -50 C58 -32 40 0 0 30 Z" fill="#fff" />
            </svg>
          </div>
          <div style={{ fontWeight: 700, fontSize: 64, color: INK, opacity: a(10) }}>Sparked Connection</div>
        </>
      )}
      <div style={{ fontSize: 36, color: GREY, opacity: a(18) }}>{line || "Personal matchmaking in London"}</div>
      <div style={{ fontWeight: 600, fontSize: 36, color: ACC, opacity: a(26) }}>{HANDLE}</div>
    </AbsoluteFill>
  );
};

/* ---------- scene router ---------- */

export const NotesScene: React.FC<{ s: any }> = ({ s }) => {
  const c: Content = toContent(s);
  switch (c.kind) {
    case "statement":
      if (c.hook) return <Chat msgs={[{ text: c.head }]} />;
      if (c.quote) return <Chat msgs={[{ text: c.head, out: true }, ...(c.accent ? [{ text: c.accent, out: true }] : [])]} delivered />;
      return <NotePage photo={c.photo} blocks={[{ t: c.head, kind: "title" }, { t: c.accent || "", kind: "body" }, { t: c.button ? `→ ${c.button}` : "", kind: "foot" }]} />;
    case "list":
      return <Checklist title={c.head} items={c.items} />;
    case "pair":
      return <Chat msgs={[{ text: c.top, label: c.topLabel, dim: 36 + 90 + 40 }, { text: c.bottom, out: true, label: c.bottomLabel }]} gap={90} delivered />;
    case "stat":
      return <NotePage photo={c.photo} blocks={[{ t: c.lead, kind: "title" }, { t: `${c.value}${c.unit ? " " + c.unit : ""}`, kind: "big" }, { t: c.label || "", kind: "body" }]} />;
    case "rows":
      return <NotePage blocks={[{ t: c.head, kind: "title" }, ...c.rows.map((r) => ({ t: `${r.label} — ${r.value}${c.unit ? " " + c.unit : ""}`, kind: "body" as const }))]} />;
    case "outro":
      return <NotesOutro line={c.line} />;
  }
};
