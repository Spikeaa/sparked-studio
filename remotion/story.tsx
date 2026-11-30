import React from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { getLogo, Logo } from "./logo";
import { Doodle } from "./doodles";
import { FreeScene, layoutSeconds, toLayout } from "./free";
import { iris } from "@remotion/transitions/iris";
import { clockWipe } from "@remotion/transitions/clock-wipe";
import musicBeats from "./music-beats.json";
import musicLevelsForBeats from "./music-levels.json";
import { BRAND, C, HANDLE, StyleProps, fit, italic, lining, paceFactor, sans, serif, toneLine, toneText, toneVars } from "./brand";
import { Backdrop, CountUp, DriftPhoto, Glow, In, RKicker, Safe, SoftWords, Sparkles, Style, clamp, soft, useStyle } from "./reels";
import { CardScene, ClipBg, FilmFinish, LeakOverlay, Marked, MaskWords, Music, PolaroidScene } from "./premium";
import { LightBg, StyledText, TextLook } from "./typography";
import { BigNumber, BoldText, ChangeScene, Columns, FontGate, HOOK_BEAT, HookScene, SolidBg, buttonAt, hookChunks } from "./bold";
import { Design } from "./designs/common";
import { NotesScene, notesMessageTimes } from "./designs/notes";
import { EditorialScene } from "./designs/editorial";
import { CinematicScene, CineFinish, Letterbox } from "./designs/cinematic";

/*
 * Story reel: Claude builds each reel from a sequence of scenes, so every reel has its own structure.
 * Scene types: hook, title, number, bars, change, line, hearts, quote, list, photo, split, polaroid, card, cta, outro.
 * Motion is gentle (Anna's brief) but every scene has its own moment: a ring drawing, bars growing,
 * a chart line tracing, hearts filling, words drifting in.
 */

type Mark = "underline" | "circle" | "highlight";
type Common = { transition?: string; clip?: string; look?: TextLook | "bold"; bg?: "dark" | "cream" | "blush" | "navy" | "berry" };
export type Scene = { doodle?: string } & (
  | { type: "layout"; bg?: any; elements?: any[]; duration?: number; transition?: string }
  | { type: "title"; kicker?: string; text: string; accent?: string; photo?: string; mark?: Mark; transition?: string }
  | { type: "polaroid"; photo: string; caption: string; text?: string; transition?: string }
  | { type: "card"; kicker?: string; text: string; accent?: string; mark?: Mark; transition?: string }
  | { type: "number"; lead: string; value: string; unit?: string; label?: string; photo?: string; transition?: string }
  | { type: "bars"; title: string; accent?: string; bars: { label: string; value: number }[]; unit?: string; highlight?: number; transition?: string }
  | { type: "hook"; text: string; transition?: string }
  | { type: "change"; title?: string; points: { label: string; value: number | string }[]; unit?: string; transition?: string }
  | { type: "cta"; kicker?: string; text: string; accent?: string; button?: string; photo?: string; transition?: string }
  | { type: "line"; title: string; points: { label: string; value: number | string }[]; unit?: string; transition?: string }
  | { type: "hearts"; lead: string; filled: number; total: number; caption?: string; transition?: string }
  | { type: "quote"; text: string; accent?: string; photo?: string; mark?: Mark; transition?: string }
  | { type: "list"; title: string; items: string[]; transition?: string }
  | { type: "photo"; photo: string; text: string; transition?: string }
  | { type: "split"; topLabel: string; top: string; bottomLabel: string; bottom: string; transition?: string }
  | { type: "outro"; line?: string; transition?: string }
) & Common;

export type StoryReelProps = { scenes: Scene[]; source?: string; photos?: string[]; music?: string; sfx?: boolean; sfxVolume?: number; design?: Design } & StyleProps;

const T = 28; // transition frames at calm pace

const words = (s?: string) => String(s || "").split(/\s+/).filter(Boolean).length;
const BASE: Record<string, (s: any) => number> = {
  title: (s) => 120 + Math.min(60, words(s.text + " " + (s.accent || "")) * 4),
  number: () => 165,
  bars: (s) => 150 + (s.bars?.length || 3) * 18,
  line: (s) => 170 + (s.points?.length || 3) * 10,
  hearts: () => 165,
  quote: (s) => 140 + Math.min(70, words(s.text + " " + (s.accent || "")) * 4),
  list: (s) => 70 + (s.items?.length || 3) * 62,
  photo: (s) => 120 + Math.min(50, words(s.text) * 3),
  split: () => 190,
  outro: () => 110,
  polaroid: (s) => 165 + Math.min(40, words(s.text) * 3),
  card: (s) => 150 + Math.min(70, words(s.text + " " + (s.accent || "")) * 4),
  hook: (s) => hookChunks(s.text).length * HOOK_BEAT + 36,
  change: () => 180,
  cta: (s) => 140 + Math.min(50, words(s.text + " " + (s.accent || "")) * 3),
  layout: (s) => Math.round(layoutSeconds(s) * 30),
};
const sceneLen = (s: Scene, k: number) => Math.round((BASE[s.type]?.(s) ?? 140) * k);

// Bold reels alternate between a soft transition (scenes overlap) and a light-leak overlay (no overlap).
// The other designs always use their own transition.
const isLeakCut = (i: number, design: Design = "bold") => design === "bold" && i % 2 === 1;
const transitionFrames = (design: Design = "bold", k = 1) => Math.round((design === "cinematic" ? 40 : design === "free" ? 24 : T) * k);
/*
 * Cutting on the beat: each scene's length is nudged (a little shorter or longer than its reading time)
 * so the moment the next scene appears lands on a beat of the reel's music. Beats come from
 * server/beats.mjs (music-beats.json); a track whose beat isn't clear enough is left alone.
 */
const FPS = 30;
const BEATS: Record<string, { period: number; offset: number; clarity: number }> = musicBeats as any;
const LEVELS_B: Record<string, { start: number }> = musicLevelsForBeats as any;
const beatGrid = (music?: string) => {
  const b = music ? BEATS[music] : undefined;
  if (!b || !(b.clarity >= 1.1)) return null;
  const period = b.period * FPS;
  const start = (LEVELS_B[music as string]?.start || 0) * FPS; // the reel's music starts this far into the track
  const offset = (((b.offset * FPS - start) % period) + period) % period;
  return { period, offset };
};

export const sceneLengths = (scenes: Scene[], k: number, design: Design = "bold", music?: string) => {
  const base = scenes.map((s) => sceneLen(s, k));
  const g = beatGrid(music);
  if (!g) return base;
  const t = transitionFrames(design, k);
  const out: number[] = [];
  let start = 0;
  scenes.forEach((s, i) => {
    let len = base[i];
    if (i < scenes.length - 1) {
      const leak = isLeakCut(i + 1, design);
      const overlap = leak ? 0 : t;
      const feel = leak ? 0 : t / 2; // the change is felt mid-transition, or right at a light-leak cut
      const want = start + len - overlap + feel;
      // nearest beat, allowing a scene to run at most 12% shorter (still readable) or 22% longer
      const lo = want - 0.12 * len;
      const hi = want + 0.22 * len;
      let best: number | null = null;
      for (let n = Math.ceil((lo - g.offset) / g.period); g.offset + n * g.period <= hi; n++) {
        const beat = g.offset + n * g.period;
        if (best === null || Math.abs(beat - want) < Math.abs(best - want)) best = beat;
      }
      if (best !== null) len = Math.round(best - start + overlap - feel);
      start += len - overlap;
    }
    out.push(len);
  });
  return out;
};

const playable = (scenes: Scene[] = []) => {
  const list = (scenes || []).filter((s) => s && BASE[s.type]);
  return list.length ? list : [{ type: "outro" } as Scene];
};

export const storyFrames = (scenes: Scene[] = [], k = 1, design: Design = "bold", music?: string) => {
  const list = playable(scenes);
  let transitions = 0;
  for (let i = 1; i < list.length; i++) if (!isLeakCut(i, design)) transitions++;
  const total = sceneLengths(list, k, design, music).reduce((a, b) => a + b, 0) - transitionFrames(design, k) * transitions;
  return Math.max(60, total);
};

/* ---------- sound effects ----------
 * Soft, quiet cues on the beats (all CC0, see library/sfx.json). Kept low so the reel stays gentle. */
type Cue = { at: number; file: string; volume: number };
const sceneCues = (s: Scene, start: number, k: number): Cue[] => {
  const at = (f: number) => start + f * k;
  switch (s.type) {
    case "hook":
      return hookChunks(s.text).map((_, j) => ({ at: at(j * HOOK_BEAT), file: "switch.wav", volume: 0.16 }));
    case "number":
      return [{ at: at(58), file: "switch.wav", volume: 0.3 }];
    case "change":
      return [
        { at: at(70), file: "switch.wav", volume: 0.26 },
        { at: at(88), file: "shutter-old.wav", volume: 0.3 },
      ];
    case "polaroid":
      return [{ at: at(10), file: "shutter-old.wav", volume: 0.3 }];
    case "card":
      return [{ at: at(4), file: "page-turn.wav", volume: 0.32 }];
    case "split":
      return [{ at: at(60), file: "page-turn.wav", volume: 0.2 }];
    case "cta":
      return s.button ? [{ at: at(buttonAt(s.text, s.accent)), file: "mouse-click.wav", volume: 0.3 }] : [];
    default:
      return [];
  }
};

const ReelSfx: React.FC<{ list: Scene[]; lens: number[]; k: number; tFrames: number; design: Design; gain?: number }> = ({ list, lens, k, tFrames, design, gain = 1 }) => {
  const cues: Cue[] = [];
  let start = 0;
  list.forEach((s, i) => {
    if (i > 0) {
      const prevEnd = start + lens[i - 1];
      start = isLeakCut(i, design) ? prevEnd : prevEnd - tFrames;
      // each design has its own sound for a new scene
      if (design === "bold") cues.push({ at: isLeakCut(i, design) ? start - 8 * k : start, file: "whoosh.wav", volume: 0.16 });
      if (design === "editorial") cues.push({ at: start, file: "page-turn.wav", volume: 0.28 });
      if (design === "notes" || design === "free") cues.push({ at: start, file: "whoosh.wav", volume: 0.08 });
    }
    if (design === "bold") cues.push(...sceneCues(s, start, k));
    if (design === "notes") cues.push(...notesMessageTimes(s).map((t) => ({ at: start + t * k, file: "switch.wav", volume: 0.22 })));
  });
  return (
    <>
      {cues.map((c, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(c.at))} durationInFrames={60} layout="none">
          <Audio src={staticFile(`sfx/${c.file}`)} volume={c.volume * gain} />
        </Sequence>
      ))}
    </>
  );
};

const designPresentation = (design: Design) => (design === "cinematic" ? fade() : slide({ direction: "from-right" }));

/** One scene drawn by a whole-reel design (everything except bold). */
/** Free reels choose a transition per scene (calm ones only). */
const freePresentation = (name: string | undefined, i: number) => {
  const n = name || ["fade", "slide-up", "wipe-left", "fade", "iris"][i % 5];
  if (n === "slide-left") return slide({ direction: "from-right" });
  if (n === "slide-right") return slide({ direction: "from-left" });
  if (n === "slide-up") return slide({ direction: "from-bottom" });
  if (n === "slide-down") return slide({ direction: "from-top" });
  if (n === "wipe-left") return wipe({ direction: "from-right" });
  if (n === "wipe-right") return wipe({ direction: "from-left" });
  if (n === "wipe-up") return wipe({ direction: "from-bottom" });
  if (n === "iris") return iris({ width: 1080, height: 1920 });
  if (n === "clock") return clockWipe({ width: 1080, height: 1920 });
  return fade();
};

const DesignScene: React.FC<{ design: Design; s: Scene; i: number; len: number }> = ({ design, s, i, len }) =>
  design === "free" ? <FreeScene s={toLayout(s, i)} i={i} len={len} /> : design === "notes" ? <NotesScene s={s} /> : design === "editorial" ? <EditorialScene s={s} i={i} /> : <CinematicScene s={s} i={i} len={len} />;

const presentationFor = (name: string | undefined, i: number) => {
  const n = name || ["fade", "slide", "fade", "wipe"][i % 4];
  if (n === "slide") return slide({ direction: i % 2 ? "from-right" : "from-bottom" });
  if (n === "wipe") return wipe({ direction: i % 2 ? "from-bottom-left" : "from-left" });
  return fade();
};

/* ---------- scene backgrounds ---------- */

const Bg: React.FC<{ photo?: string; clip?: string; len: number; i: number; tint?: string; sparkles: boolean }> = ({ photo, clip, len, i, tint, sparkles }) => (
  <>
    {clip ? <ClipBg clip={clip} len={len} /> : photo ? <DriftPhoto file={photo} len={len} dir={i % 2 ? -1 : 1} dark={0.74} /> : <Backdrop tint={tint} />}
    <Glow />
    {sparkles ? <Sparkles seed={`s${i}`} /> : null}
  </>
);

const Brand: React.FC<{ light?: boolean }> = ({ light }) => (
  <In at={0} len={24} style={{ position: "absolute", top: 150, left: 90, fontFamily: serif, fontWeight: 600, fontSize: 40, color: light ? C.navy : C.cream, opacity: 0.85 }}>
    {BRAND}
  </In>
);

/* ---------- scenes ---------- */

const TitleScene: React.FC<{ s: Extract<Scene, { type: "title" }> }> = ({ s }) => {
  const { tone } = useStyle();
  return (
    <Safe>
      {s.kicker ? <RKicker at={8}>{s.kicker}</RKicker> : null}
      <MaskWords text={s.text} at={18} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(s.text, 108, 36), lineHeight: 1.05, color: C.cream }} />
      {s.accent ? <div><Marked text={s.accent} at={18 + words(s.text) * 3.5 + 10} mark={s.mark || "underline"} size={fit(s.accent, 104, 26)} /></div> : null}
    </Safe>
  );
};

const LineScene: React.FC<{ s: Extract<Scene, { type: "line" }> }> = ({ s }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const pts = (s.points || []).slice(0, 6);
  const W = 760;
  const H = 520;
  const vals = pts.map((p) => Number(p.value) || 0);
  const lo = Math.min(...vals);
  const hiV = Math.max(...vals);
  const pad = (hiV - lo) * 0.25 || 1;
  const x = (i: number) => (pts.length === 1 ? W / 2 : (i / (pts.length - 1)) * W);
  const y = (v: number) => H - ((v - (lo - pad)) / (hiV + pad - (lo - pad))) * H;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(Number(p.value))}`).join(" ");
  const t = interpolate(f, [30 * k, 120 * k], [0, 1], { ...clamp, easing: soft });
  const len = 2400;
  return (
    <Safe>
      <SoftWords text={s.title} at={6} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(s.title, 64, 48), lineHeight: 1.12, color: C.cream }} />
      <svg width={W + 60} height={H + 90} style={{ overflow: "visible", marginTop: 20 }}>
        <g transform="translate(40 30)">
          <line x1={0} y1={H} x2={W} y2={H} stroke="rgba(248,245,241,0.18)" strokeWidth={2} />
          <path d={d} fill="none" stroke={toneLine(tone)} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - t)} />
          {pts.map((p, i) => {
            const show = interpolate(f, [(30 + (i / Math.max(1, pts.length - 1)) * 90) * k, (45 + (i / Math.max(1, pts.length - 1)) * 90) * k], [0, 1], clamp);
            const last = i === pts.length - 1;
            return (
              <g key={i} opacity={show}>
                <circle cx={x(i)} cy={y(Number(p.value))} r={last ? 16 : 11} fill={last ? toneLine(tone) : C.cream} />
                <text x={x(i)} y={y(Number(p.value)) - 34} textAnchor="middle" fontFamily={serif} fontWeight={700} fontSize={last ? 58 : 44} fill={last ? toneLine(tone) : C.cream}>
                  {p.value}
                  {last && s.unit ? ` ${s.unit}` : ""}
                </text>
                <text x={x(i)} y={H + 52} textAnchor="middle" fontFamily={sans} fontSize={28} fill="rgba(248,245,241,0.7)">
                  {p.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </Safe>
  );
};

const HEART = "M0 30 C-40 0 -58 -32 -32 -50 C-16 -60 0 -50 0 -36 C0 -50 16 -60 32 -50 C58 -32 40 0 0 30 Z";
const HeartsScene: React.FC<{ s: Extract<Scene, { type: "hearts" }> }> = ({ s }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const total = Math.max(2, Math.min(10, Number(s.total) || 3));
  const filled = Math.max(0, Math.min(total, Number(s.filled) || 1));
  const perRow = total > 5 ? 5 : total;
  return (
    <Safe>
      <SoftWords text={s.lead} at={6} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(s.lead, 66, 50), lineHeight: 1.12, color: C.cream }} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${perRow}, 150px)`, gap: 22, marginTop: 20 }}>
        {Array.from({ length: total }).map((_, i) => {
          const appear = interpolate(f, [(24 + i * 6) * k, (40 + i * 6) * k], [0, 1], { ...clamp, easing: soft });
          const fillT = i < filled ? interpolate(f, [(70 + i * 14) * k, (90 + i * 14) * k], [0, 1], clamp) : 0;
          return (
            <svg key={i} width={150} height={140} viewBox="-70 -70 140 120" style={{ opacity: appear, transform: `scale(${0.8 + appear * 0.2 + fillT * 0.06})` }}>
              <path d={HEART} fill="none" stroke="rgba(248,245,241,0.55)" strokeWidth={4} />
              <path d={HEART} fill={toneLine(tone)} opacity={fillT} />
            </svg>
          );
        })}
      </div>
      {s.caption ? (
        <In at={110} style={{ fontFamily: sans, fontSize: 32, lineHeight: 1.4, color: "rgba(248,245,241,0.85)", maxWidth: 820 }}>
          {s.caption}
        </In>
      ) : null}
    </Safe>
  );
};

const QuoteScene: React.FC<{ s: Extract<Scene, { type: "quote" }> }> = ({ s }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const mark = interpolate(f, [0, 30 * k], [0, 1], { ...clamp, easing: soft });
  return (
    <Safe justify="flex-end">
      <div style={{ fontFamily: serif, fontSize: 300, lineHeight: 0.6, height: 140, opacity: mark * 0.8, translate: `0 ${(1 - mark) * 30}px`, ...toneText(tone) }}>“</div>
      <MaskWords text={s.text} at={18} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(s.text, 96, 44), lineHeight: 1.08, color: C.cream }} />
      {s.accent ? <div><Marked text={s.accent} at={18 + words(s.text) * 3.5 + 12} mark={s.mark || "circle"} size={fit(s.accent, 104, 24)} /></div> : null}
    </Safe>
  );
};

const ListScene: React.FC<{ s: Extract<Scene, { type: "list" }> }> = ({ s }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const items = (s.items || []).slice(0, 4);
  return (
    <Safe>
      <SoftWords text={s.title} at={6} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(s.title, 76, 40), lineHeight: 1.08, color: C.cream }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 34, marginTop: 10 }}>
        {items.map((it, i) => {
          const at = (40 + i * 62) * k;
          const t = interpolate(f, [at, at + 30 * k], [0, 1], { ...clamp, easing: soft });
          const next = (40 + (i + 1) * 62) * k;
          const dim = i < items.length - 1 ? interpolate(f, [next, next + 20 * k], [1, 0.55], clamp) : 1;
          return (
            <div key={i} style={{ display: "flex", gap: 28, alignItems: "flex-start", opacity: t * dim, translate: `${(1 - t) * -40}px 0`, filter: `blur(${(1 - t) * 6}px)` }}>
              <div style={{ flex: "none", width: 76, height: 76, borderRadius: "50%", border: `2px solid ${toneLine(tone)}`, display: "grid", placeItems: "center", ...italic, fontWeight: 600, fontSize: 44, color: toneLine(tone), ...lining }}>
                {i + 1}
              </div>
              <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(it, 54, 40, 40), lineHeight: 1.15, color: C.cream, paddingTop: 8 }}>{it}</div>
            </div>
          );
        })}
      </div>
    </Safe>
  );
};

const PhotoScene: React.FC<{ s: Extract<Scene, { type: "photo" }> }> = ({ s }) => (
  <Safe justify="flex-end">
    <div style={{ width: 90, height: 3, background: C.cream, opacity: 0.7 }} />
    <MaskWords text={s.text} at={14} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(s.text, 84, 50, 56), lineHeight: 1.12, color: C.cream }} />
  </Safe>
);

const SplitScene: React.FC<{ s: Extract<Scene, { type: "split" }> }> = ({ s }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const line = interpolate(f, [70 * k, 100 * k], [0, 1], { ...clamp, easing: soft });
  const strike = interpolate(f, [60 * k, 80 * k], [0, 1], { ...clamp, easing: soft });
  return (
    <Safe>
      <In at={6} style={{ fontFamily: sans, fontWeight: 600, fontSize: 28, letterSpacing: "0.26em", textTransform: "uppercase", color: "rgba(248,245,241,0.6)" }}>{s.topLabel}</In>
      <div style={{ position: "relative" }}>
        <SoftWords text={s.top} at={14} style={{ fontFamily: serif, fontWeight: 500, fontSize: fit(s.top, 60, 60, 42), lineHeight: 1.15, color: "rgba(248,245,241,0.7)" }} />
        <div style={{ position: "absolute", left: 0, top: "50%", height: 4, width: `${strike * 100}%`, background: "rgba(248,245,241,0.55)", borderRadius: 2 }} />
      </div>
      <div style={{ width: `${line * 100}%`, height: 2, background: toneLine(tone), margin: "16px 0" }} />
      <In at={96} style={{ fontFamily: sans, fontWeight: 600, fontSize: 28, letterSpacing: "0.26em", textTransform: "uppercase", color: toneLine(tone) }}>{s.bottomLabel}</In>
      <SoftWords text={s.bottom} at={104} style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(s.bottom, 74, 56, 50), lineHeight: 1.1, color: C.cream }} />
    </Safe>
  );
};

const OutroScene: React.FC<{ s: Extract<Scene, { type: "outro" }>; source?: string }> = ({ s, source }) => {
  const f = useCurrentFrame();
  const { k, tone } = useStyle();
  const draw = interpolate(f, [5 * k, 60 * k], [0, 1], { ...clamp, easing: soft });
  const len = 520;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 30, padding: "0 120px" }}>
      <svg width={180} height={160} viewBox="-90 -80 180 150">
        <path d={HEART} transform="scale(1.4)" fill="none" stroke={toneLine(tone)} strokeWidth={4} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
      </svg>
      {getLogo() ? (
        <In at={26}>
          <Logo height={190} onDark />
        </In>
      ) : (
        <In at={30} style={{ fontFamily: serif, fontWeight: 600, fontSize: 84, color: C.cream, textAlign: "center", lineHeight: 1 }}>{BRAND}</In>
      )}
      <In at={48} style={{ fontFamily: sans, fontSize: 32, color: "rgba(248,245,241,0.8)", textAlign: "center" }}>{s.line || "Personal matchmaking in London"}</In>
      <In at={62} style={{ fontFamily: sans, fontWeight: 600, fontSize: 32, ...toneText(tone) }}>{HANDLE}</In>
      {source ? (
        <In at={70} style={{ position: "absolute", bottom: 380, fontFamily: sans, fontSize: 22, color: "rgba(248,245,241,0.5)", textAlign: "center" }}>Source: {source}</In>
      ) : null}
    </AbsoluteFill>
  );
};

const STYLED = ["title", "quote", "photo"];
const renderScene = (s: Scene, i: number, source: string | undefined, media: boolean) => {
  const light = s.bg === "cream" || s.bg === "blush";
  const boldBg = light ? "light" : s.bg === "berry" ? "berry" : "dark";
  if (STYLED.includes(s.type) && s.look === "bold") {
    const t = s as any;
    return <BoldText kicker={t.kicker} text={t.text} accent={t.accent} bg={boldBg} bottom={media && !light && s.bg !== "navy" && s.bg !== "berry"} />;
  }
  if (STYLED.includes(s.type) && s.look && s.look !== "editorial") {
    const t = s as any;
    return <StyledText look={s.look as TextLook} kicker={t.kicker} text={t.text} accent={t.accent} light={light} />;
  }
  switch (s.type) {
    case "title": return <TitleScene s={s} />;
    case "number": return <BigNumber lead={s.lead} value={s.value} unit={s.unit} label={s.label} berry={s.bg === "berry"} />;
    case "bars": return <Columns title={s.title} accent={s.accent} bars={s.bars} unit={s.unit} highlight={s.highlight} />;
    case "hook": return <HookScene text={s.text} />;
    case "change": return <ChangeScene title={s.title} points={s.points} unit={s.unit} />;
    case "cta": return <BoldText kicker={s.kicker} text={s.text} accent={s.accent} button={s.button} bg={light ? "light" : s.bg === "berry" ? "berry" : "dark"} bottom={media && !light && !s.bg} />;
    case "line": return <LineScene s={s} />;
    case "hearts": return <HeartsScene s={s} />;
    case "quote": return <QuoteScene s={s} />;
    case "list": return <ListScene s={s} />;
    case "photo": return <PhotoScene s={s} />;
    case "split": return <SplitScene s={s} />;
    case "outro": return <OutroScene s={s} source={source} />;
    case "polaroid": return <PolaroidScene photo={s.photo} caption={s.caption} text={s.text} i={i} />;
    case "card": return <CardScene kicker={s.kicker} text={s.text} accent={s.accent} mark={s.mark} />;
    default: return null;
  }
};

export const StoryReel: React.FC<StoryReelProps> = (p) => {
  const k = paceFactor(p.pace);
  const tone = p.tone || "rose";
  const sparkles = p.sparkles !== false;
  const scenes = (p.scenes || []).filter((s) => s && BASE[s.type]);
  const list = scenes.length ? scenes : ([{ type: "outro" }] as Scene[]);
  const design: Design = (["notes", "editorial", "cinematic", "free"] as Design[]).includes(p.design as Design) ? (p.design as Design) : "bold";
  const tFrames = transitionFrames(design, k);
  const lens = sceneLengths(list, k, design, p.music);
  const tints = [C.rose, C.peach, C.rose, C.berry];

  if (design !== "bold") {
    return (
      <Style.Provider value={{ k, tone }}>
        <AbsoluteFill style={{ backgroundColor: design === "cinematic" ? "#000" : "#fff", ...toneVars(tone) }}>
          <FontGate>
            <TransitionSeries>
              {list.flatMap((s, i) => {
                const len = lens[i];
                const seq = (
                  <TransitionSeries.Sequence key={`s${i}`} durationInFrames={len}>
                    <DesignScene design={design} s={s} i={i} len={len} />
                  </TransitionSeries.Sequence>
                );
                if (i === 0) return [seq];
                return [<TransitionSeries.Transition key={`t${i}`} presentation={(design === "free" ? freePresentation(s.transition, i) : designPresentation(design)) as any} timing={linearTiming({ durationInFrames: tFrames })} />, seq];
              })}
            </TransitionSeries>
          </FontGate>
          {design === "cinematic" ? (
            <>
              <CineFinish />
              <Letterbox />
            </>
          ) : null}
          <Music track={p.music} frames={storyFrames(list, k, design, p.music)} />
          {p.sfx !== false ? <ReelSfx list={list} lens={lens} k={k} tFrames={tFrames} design={design} gain={p.sfxVolume ?? 1} /> : null}
        </AbsoluteFill>
      </Style.Provider>
    );
  }

  return (
    <Style.Provider value={{ k, tone }}>
      <AbsoluteFill style={{ backgroundColor: C.navyDeep }}>
        <FontGate>
        <TransitionSeries>
          {list.flatMap((s, i) => {
            const len = lens[i];
            const photo = s.type === "polaroid" ? undefined : "photo" in s ? s.photo : undefined;
            const clip = p.look === "navy" ? undefined : s.clip;
            const bgPhoto = p.look === "navy" && s.type !== "photo" ? undefined : photo;
            const light = s.bg === "cream" || s.bg === "blush";
            const solid = s.bg === "navy" || s.bg === "berry" ? s.bg : null;
            const own = s.type === "hook" || s.type === "change";
            const seq = (
              <TransitionSeries.Sequence key={`s${i}`} durationInFrames={len}>
                <AbsoluteFill>
                  {own ? null : light ? (
                    <LightBg variant={s.bg as "cream" | "blush"} />
                  ) : solid ? (
                    <SolidBg variant={solid} />
                  ) : (
                    <Bg photo={bgPhoto} clip={clip} len={len} i={i} tint={tints[i % tints.length]} sparkles={sparkles} />
                  )}
                  {s.type !== "outro" && !own ? <Brand light={light} /> : null}
                  {renderScene(s, i, p.source, !light && !solid && !!(clip || bgPhoto))}
                  {s.doodle ? <Doodle kind={s.doodle} i={i} len={len} color={solid === "berry" ? C.cream : undefined} /> : null}
                </AbsoluteFill>
              </TransitionSeries.Sequence>
            );
            if (i === 0) return [seq];
            if (isLeakCut(i))
              return [
                <TransitionSeries.Overlay key={`o${i}`} durationInFrames={Math.round(36 * k)}>
                  <LeakOverlay seed={i * 7} tone={tone} />
                </TransitionSeries.Overlay>,
                seq,
              ];
            return [
              <TransitionSeries.Transition key={`t${i}`} presentation={presentationFor(s.transition, i) as any} timing={linearTiming({ durationInFrames: tFrames })} />,
              seq,
            ];
          })}
        </TransitionSeries>
        </FontGate>
        <FilmFinish />
        <Music track={p.music} frames={storyFrames(list, k, "bold", p.music)} />
        {p.sfx !== false ? <ReelSfx list={list} lens={lens} k={k} tFrames={tFrames} design="bold" gain={p.sfxVolume ?? 1} /> : null}
      </AbsoluteFill>
    </Style.Provider>
  );
};
