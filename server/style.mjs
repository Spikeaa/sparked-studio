import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DATA } from "./paths.mjs";
import { library } from "./store.mjs";

/*
 * "My style": the settings every new post is made with, learned from what Anna says about her posts.
 *
 * Weighted settings (designs, colours, music) hold a number 0-3: 0 = never, 1 = normal, 2+ = more often.
 * Her words ("more of the magazine look") move them in steps; a plain thumbs up or down, an approval or a
 * skip nudges them a little. Everything she can see in plain words on the My style page, and every change
 * she can undo.
 */

const FILE = path.join(DATA, "style.json");

export const DESIGN_NAMES = { bold: "Bold", notes: "Notes & texts", editorial: "Magazine", cinematic: "Cinematic", free: "Free (designed fresh each time)" };
export const TONE_NAMES = { rose: "Rose", peach: "Peach", berry: "Berry" };
export const FEEL_NAMES = { warm: "Warm", witty: "Witty", funny: "Funny", contemplative: "Contemplative", uplifting: "Uplifting" };
export const FEEL_GUIDE = {
  warm: "warm and wise, like a kind friend who knows love well (her signature voice)",
  witty: "clever and playful: a wry observation or a neat twist of words, still kind, never mean",
  funny: "genuinely funny and relatable: a light, laugh-out-loud dating truth, gentle humour, never at anyone's expense",
  contemplative: "quiet and reflective: a thoughtful line that makes people pause, slower, deeper, a little poetic",
  uplifting: "hopeful and encouraging: leaves people feeling braver and lighter about love",
};
const GROUPS = { design: DESIGN_NAMES, tone: TONE_NAMES, feel: FEEL_NAMES };
export const CHOICES = {
  pace: { slow: "Slow", calm: "Calm", lively: "Lively" },
  footage: { none: "No footage", less: "Less footage", normal: "Some footage", more: "More footage" },
  words: { fewer: "Fewer words", normal: "Normal amount of words", more: "More words" },
  hooks: { questions: "Questions", statements: "Bold statements", mix: "A mix" },
  sfx: { off: "Off", soft: "Soft", normal: "Normal" },
  musicOn: { on: "With music", off: "Without music" },
  explore: { rarely: "Rarely", sometimes: "Sometimes", often: "Often" },
};
const EXPLORE = { rarely: 0.1, sometimes: 0.2, often: 0.35 };
export const LEVELS = { never: 0, less: 0.5, normal: 1, more: 2 };

const defaults = () => ({
  design: { ...Object.fromEntries(Object.keys(DESIGN_NAMES).map((k) => [k, 1])), free: 1.75 },
  tone: Object.fromEntries(Object.keys(TONE_NAMES).map((k) => [k, 1])),
  feel: { warm: 1, witty: 1, funny: 0.5, contemplative: 1, uplifting: 1 },
  musicOn: "on",
  music: {},
  pace: "calm",
  footage: "normal",
  words: "normal",
  hooks: "mix",
  sfx: "normal",
  sparkles: true,
  explore: "sometimes",
});

const read = () => {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return null;
  }
};
let state = read() || { settings: defaults(), history: [] };
state.settings = { ...defaults(), ...state.settings };
for (const g of ["design", "tone", "feel"]) state.settings[g] = { ...defaults()[g], ...state.settings[g] };
state.history ||= [];
const save = () => {
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, FILE);
};

export const getStyle = () => state;
const id = () => crypto.randomBytes(5).toString("hex");
const musicTitle = (f) => library.music.find((m) => m.file === f)?.title || f;
const musicW = (f) => state.settings.music[f] ?? 1;

/** A weight in plain words. */
export const levelWord = (w) => (w <= 0 ? "never" : w < 0.8 ? "less" : w < 1.5 ? "normal" : "more");

/* ---------------- reading and writing one setting ---------------- */

/** Settings are addressed as "pace", "design.editorial", "tone.berry", "music.659.mp3". */
const getValue = (key) => {
  const [group, ...rest] = key.split(".");
  const sub = rest.join(".");
  if (group === "music") return musicW(sub);
  if (GROUPS[group]) return state.settings[group][sub];
  return state.settings[group];
};

const setValue = (key, value) => {
  const [group, ...rest] = key.split(".");
  const sub = rest.join(".");
  if (group === "music" || GROUPS[group]) state.settings[group][sub] = value;
  else state.settings[group] = value;
};

/** Is this a real setting, and what value would "to" give it? Returns null if it makes no sense. */
const resolve = (key, to) => {
  const [group, ...rest] = String(key || "").split(".");
  const sub = rest.join(".");
  const t = String(to ?? "").toLowerCase().trim();
  if (GROUPS[group] || group === "music") {
    const names = GROUPS[group] || Object.fromEntries(library.music.map((m) => [m.file, m.title]));
    if (!names[sub]) return null;
    const cur = getValue(key);
    let next;
    if (t === "more") next = Math.min(3, Math.max(cur, 1) + 0.75);
    else if (t === "less") next = Math.max(0.25, Math.min(cur, 1) - 0.4);
    else if (t in LEVELS) next = LEVELS[t];
    else if (Number.isFinite(Number(t))) next = Math.max(0, Math.min(3, Number(t)));
    else return null;
    return Math.round(next * 100) / 100;
  }
  if (group === "sparkles") return ["on", "true", "yes"].includes(t) ? true : ["off", "false", "no"].includes(t) ? false : null;
  if (CHOICES[group] && !sub) return CHOICES[group][t] ? t : null;
  return null;
};

/** A change in Anna's words, for the "Got it" chips and the history. */
export const changeLabel = (key, value) => {
  const [group, ...rest] = key.split(".");
  const sub = rest.join(".");
  const lvl = levelWord(value);
  const lvlText = { never: "Never", less: "Less", normal: "Normal amount of", more: "More" }[lvl];
  if (group === "design") return lvl === "normal" ? `${DESIGN_NAMES[sub]}: back to normal` : `${lvlText} ${DESIGN_NAMES[sub]}`;
  if (group === "tone") return lvl === "normal" ? `${TONE_NAMES[sub]} colour: back to normal` : `${lvlText} ${TONE_NAMES[sub].toLowerCase()} colour`;
  if (group === "music") return lvl === "never" ? `Never use “${musicTitle(sub)}”` : lvl === "more" ? `More of “${musicTitle(sub)}”` : lvl === "less" ? `Less of “${musicTitle(sub)}”` : `“${musicTitle(sub)}”: back to normal`;
  if (group === "feel") return lvl === "normal" ? `${FEEL_NAMES[sub]} posts: back to normal` : `${lvlText} ${FEEL_NAMES[sub].toLowerCase()} posts`;
  if (group === "musicOn") return CHOICES.musicOn[value];
  if (group === "pace") return `Pace: ${CHOICES.pace[value].toLowerCase()}`;
  if (group === "footage") return CHOICES.footage[value];
  if (group === "words") return CHOICES.words[value];
  if (group === "hooks") return `Openings: ${CHOICES.hooks[value].toLowerCase()}`;
  if (group === "sfx") return `Sound effects: ${CHOICES.sfx[value].toLowerCase()}`;
  if (group === "sparkles") return value ? "Sparkles on" : "Sparkles off";
  if (group === "explore") return `Try new things: ${CHOICES.explore[value].toLowerCase()}`;
  return key;
};

/**
 * Apply a list of {setting, to} changes. Records one history entry (so each change can be undone)
 * and returns the changes that actually did something.
 */
export const applyChanges = (list, { from = "feedback", said = "", postId = null, quiet = false, notes = [] } = {}) => {
  const done = [];
  for (const c of Array.isArray(list) ? list : []) {
    const key = String(c?.setting || "");
    if (done.some((d) => d.setting === key)) continue;
    const next = resolve(key, c?.to);
    if (next === null) continue;
    const before = getValue(key);
    if (before === next) continue;
    setValue(key, next);
    done.push({ setting: key, before, after: next, label: changeLabel(key, next) });
  }
  if (done.length || notes.length) {
    const entry = { id: id(), at: new Date().toISOString(), from, said: String(said).slice(0, 400), postId, changes: done, notes, quiet, undone: [] };
    state.history.push(entry);
    state.history = state.history.slice(-200);
    save();
    return entry;
  }
  return null;
};

/** Undo one change (or a whole entry when index is missing). */
export const undoChange = (entryId, index) => {
  const e = state.history.find((h) => h.id === entryId);
  if (!e) return false;
  const idx = index == null ? e.changes.map((_, i) => i) : [Number(index)];
  for (const i of idx) {
    const c = e.changes[i];
    if (!c || e.undone.includes(i)) continue;
    setValue(c.setting, c.before);
    e.undone.push(i);
  }
  save();
  return true;
};

/** Anna sets something herself on the My style page. */
export const setDirect = (key, to) => applyChanges([{ setting: key, to }], { from: "manual" });

export const resetStyle = () => {
  const before = state.settings;
  state.settings = defaults();
  state.history.push({ id: id(), at: new Date().toISOString(), from: "reset", said: "", postId: null, changes: [], notes: [], quiet: false, undone: [], snapshot: before });
  save();
};

/* ---------------- small nudges from thumbs, approvals and skips ---------------- */

/** liked: +1 for a like, -1 for a dislike. strength: 1 for a thumb, 0.5 for an approval or a skip. */
export const nudge = (post, liked, strength = 1, from = "thumb") => {
  const step = 0.2 * strength * Math.sign(liked);
  const list = [];
  const p = post.props || {};
  const bump = (group, sub) => {
    const cur = group === "music" ? musicW(sub) : state.settings[group]?.[sub];
    if (cur == null || cur <= 0) return; // never touch a "never"
    const next = Math.round(Math.max(0.25, Math.min(3, cur + step)) * 100) / 100;
    if (next !== cur) list.push({ setting: `${group}.${sub}`, to: String(next) });
  };
  if (p.design && post.template === "story-reel") bump("design", p.design);
  if (p.tone) bump("tone", p.tone);
  if (p.music) bump("music", p.music);
  if (post.feel) bump("feel", post.feel);
  return applyChanges(list, { from, postId: post.id, quiet: true });
};

/* ---------------- using the style to make posts ---------------- */

/**
 * Pick one option by her weights. Weights are squared so "more" clearly shows up in the next batch
 * (more = about half of all picks), and options already used in this batch count for less, so a batch stays varied.
 * Now and then ("try new things") it picks any option she hasn't ruled out.
 */
const weightedPick = (weights, { avoid, used = [] } = {}) => {
  const explore = Math.random() < EXPLORE[state.settings.explore];
  const entries = Object.entries(weights)
    .filter(([k, w]) => w > 0 && k !== avoid)
    .map(([k, w]) => [k, w * w * (used.includes(k) ? 0.35 : 1)]);
  if (!entries.length) return Object.keys(weights).find((k) => k !== avoid) || Object.keys(weights)[0];
  if (explore) return entries[Math.floor(Math.random() * entries.length)][0];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) if ((r -= w) <= 0) return k;
  return entries[entries.length - 1][0];
};

/** The designs for the next n reels: by her weights, never the same twice in a row. */
export const planDesigns = (n, prev) => {
  const w = { ...state.settings.design };
  if (state.settings.footage === "none") w.cinematic = 0; // a film without footage isn't one
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = weightedPick(w, { avoid: prev, used: out });
    out.push(d);
    prev = d;
  }
  return out;
};

export const pickTone = () => weightedPick(state.settings.tone);

/** The feel (tone of voice) for each of the next n posts, spread across the batch. */
export const planFeels = (n) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(weightedPick(state.settings.feel, { used: out }));
  return out;
};

/** Keep Claude's music choice if she's fine with it; otherwise pick by her weights. */
export const pickMusic = (chosen) => {
  const files = library.music.map((m) => m.file);
  if (chosen && files.includes(chosen) && musicW(chosen) > 0 && Math.random() < Math.min(1, musicW(chosen))) return chosen;
  return weightedPick(Object.fromEntries(files.map((f) => [f, musicW(f)])));
};

/** Settings the renderer uses directly. */
export const renderStyle = () => ({
  pace: state.settings.pace,
  sparkles: state.settings.sparkles,
  sfx: state.settings.sfx !== "off",
  sfxVolume: state.settings.sfx === "soft" ? 0.5 : 1,
  withMusic: state.settings.musicOn !== "off",
});

/** Footage rules: none removes it, less keeps one clip per reel (cinematic reels keep theirs). */
export const applyFootage = (props) => {
  if (!Array.isArray(props.scenes)) return;
  const f = state.settings.footage;
  if (f === "none") for (const s of props.scenes) delete s.clip;
  if (f === "less" && props.design !== "cinematic") {
    let kept = 0;
    for (const s of props.scenes) if (s.clip && kept++ >= 1) delete s.clip;
  }
};

/** Her style, written for Claude. */
export const styleBlock = () => {
  const s = state.settings;
  const group = (obj, names) =>
    Object.entries(obj)
      .map(([k, w]) => `${names[k] || k} (${levelWord(w)})`)
      .join(", ");
  const music = library.music.map((m) => ({ ...m, w: musicW(m.file) }));
  const fav = music.filter((m) => m.w >= 1.5).map((m) => m.file);
  const never = music.filter((m) => m.w <= 0).map((m) => m.file);
  const words = { fewer: "Keep on-screen text at the short end of every limit: one idea per scene, about 3-7 words per line.", normal: "Normal amounts of on-screen text.", more: "She likes a bit more text on screen: use the full character limits where it helps." }[s.words];
  const hooks = { questions: "Open reels with a question where it fits.", statements: "Open reels with a bold statement rather than a question.", mix: "Mix questions and bold statements as openings." }[s.hooks];
  const footage = { none: "Do not use footage (no \"clip\"); use photos and solid colours.", less: "Use footage sparingly: at most 1 scene with a clip per reel.", normal: "Footage behind 1-2 scenes per reel is fine.", more: "She likes footage: use a clip behind most scenes where it fits." }[s.footage];
  return `ANNA'S STYLE (learned from her feedback; follow it)
- Reel designs she likes: ${group(s.design, DESIGN_NAMES)}.
- Colours: ${group(s.tone, TONE_NAMES)}.
- Feels (tone of voice) she likes: ${group(s.feel, FEEL_NAMES)}.
- Pace: ${s.pace}.
- ${footage}
- ${words}
- ${hooks}
${fav.length ? `- Her favourite music: ${fav.join(", ")}.\n` : ""}${never.length ? `- Never use this music: ${never.join(", ")}.\n` : ""}`;
};

/** The settings Claude may change, for the feedback prompt. */
export const settingsMenu = () => {
  const s = state.settings;
  const w = (obj) => Object.entries(obj).map(([k, v]) => `${k}=${levelWord(v)}`).join(", ");
  return `SETTINGS YOU CAN CHANGE (current value in brackets)
- "design.bold", "design.notes" (iPhone notes and texts), "design.editorial" (magazine), "design.cinematic" (short film with footage), "design.free" (a new layout designed for every reel): to "more" | "less" | "never" | "normal"  [${w(s.design)}]
- "tone.rose", "tone.peach", "tone.berry" (colour themes): "more" | "less" | "never" | "normal"  [${w(s.tone)}]
- "feel.warm", "feel.witty", "feel.funny", "feel.contemplative", "feel.uplifting" (tone of voice of the writing): "more" | "less" | "never" | "normal"  [${w(s.feel)}]
- "musicOn" (music on reels at all): "on" | "off"  [${s.musicOn}]
- "music.<file>": "more" | "less" | "never" | "normal"  [${library.music.map((m) => `${m.file} "${m.title}" (${m.mood})=${levelWord(musicW(m.file))}`).join("; ")}]
- "pace": "slow" | "calm" | "lively"  [${s.pace}]
- "footage" (moving video behind the words): "none" | "less" | "normal" | "more"  [${s.footage}]
- "words" (amount of text on screen): "fewer" | "normal" | "more"  [${s.words}]
- "hooks" (how reels open): "questions" | "statements" | "mix"  [${s.hooks}]
- "sfx" (little sound effects on cuts and words): "off" | "soft" | "normal"  [${s.sfx}]
- "sparkles": "on" | "off"  [${s.sparkles ? "on" : "off"}]`;
};
