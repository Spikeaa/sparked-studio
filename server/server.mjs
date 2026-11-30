import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { exec, execFile } from "node:child_process";
import { APP, DATA, MEDIA, PUBLIC, ROOT } from "./paths.mjs";
import { VOICE_KINDS, addNote, applyTidy, undoTidy, findPost, getDb, getVoice, library, logTalk, newId, removeNote, save } from "./store.mjs";
import { askClaude, findClaude } from "./claude.mjs";
import { feedbackPrompt, generatePrompt, getPillars, musicSearchPrompt, revisePrompt, talkPrompt, tidyPrompt } from "./prompts.mjs";

/** Merge Voice of Anna notes with Claude. Refuses any result that would lose a note or a rule. */
const tidyVoice = async () => {
  const notes = getVoice().notes;
  if (notes.length < 6) throw new Error("There aren't enough notes to tidy yet.");
  const r = await askClaude(tidyPrompt(notes), { timeoutMs: 4 * 60 * 1000 });
  const byId = new Map(notes.map((n) => [n.id, n]));
  const seen = new Set();
  const out = [];
  for (const n of Array.isArray(r.notes) ? r.notes : []) {
    const from = (Array.isArray(n.from) ? n.from : []).map(String).filter((id) => byId.has(id) && !seen.has(id));
    const text = String(n.text || "").trim().slice(0, 400);
    if (!from.length || !text || !VOICE_KINDS.includes(n.kind)) continue;
    from.forEach((id) => seen.add(id));
    const src = from.map((id) => byId.get(id));
    if (src.length === 1 && src[0].text === text && src[0].kind === n.kind) out.push(src[0]);
    else out.push({ id: newId(), kind: n.kind, text, at: src.map((x) => x.at).sort().at(-1), from: `Tidied from ${src.length} note${src.length > 1 ? "s" : ""}`, merged: src.map((x) => x.id) });
  }
  const lost = notes.filter((n) => !seen.has(n.id));
  const rulesLost = lost.some((n) => n.kind === "rule");
  if (lost.length || rulesLost || out.length < Math.ceil(notes.length * 0.3)) throw new Error("The tidy-up would have lost some notes, so nothing was changed.");
  return applyTidy(out, r.summary);
};
let lastAutoTidy = 0;
/** Once a week, if her notes have grown long, tidy them quietly (she can undo it on the Voice page). */
const maybeTidy = () => {
  const v = getVoice();
  const week = 7 * 24 * 3600 * 1000;
  const last = Math.max(lastAutoTidy, v.tidy?.at ? new Date(v.tidy.at).getTime() : 0);
  if (v.notes.length < 40 || Date.now() - last < week) return;
  lastAutoTidy = Date.now();
  enqueue(() => tidyVoice().catch((e) => console.warn("Tidy skipped:", e.message)));
};
import { FEEL_NAMES, applyChanges, applyFootage, getStyle, nudge, pickMusic, pickTone, planDesigns, planFeels, renderStyle, resetStyle, setDirect, undoChange } from "./style.mjs";

/** Lessons come back as {kind, text} (or a plain sentence from older prompts). */
const keepLesson = (lesson, from) => {
  if (!lesson || lesson === "null") return;
  if (typeof lesson === "string") return addNote("like", lesson, from);
  if (lesson.text) addNote(lesson.kind === "avoid" ? "avoid" : "like", lesson.text, from);
};
import { refreshBundle, removeMedia, renderPost, warmUp } from "./render.mjs";
import { analyseMusic } from "./beats.mjs";
import { getChanges, requestChange, undoChange as undoCodeChange } from "./fixer.mjs";
import { backup, cleanUp, health } from "./health.mjs";

const STARTED_AT = new Date().toISOString();
/** Restart with the new code: the launcher starts the app again straight away (exit code 75). */
const restart = () => {
  if (process.env.STUDIO_SUPERVISED === "1") setTimeout(() => process.exit(75), 1500);
  else console.log("  A change was applied. Restart Sparked Studio to use it.");
};
import { getBusiness, markTestimonialUsed, setBusiness } from "./business.mjs";
import { TMP, addPhoto, addVideo, getInspiration, getMine, removeMine, setDescription, whenLibraryChanges } from "./mine.mjs";
whenLibraryChanges(refreshBundle);
import { assignSlot } from "./schedule.mjs";
import { cancelRemote, checkConnection, igMusicReady, isFinal, publicConfig, refreshPost, searchIgMusic, setConfig, syncPost } from "./zernio.mjs";

/* ---------------- posting (Zernio): one send at a time ---------------- */

let postChain = Promise.resolve();
/** Send (or re-send, or take back) a post in Zernio. Runs in the background; the post shows its state. */
const queueSync = (post) => {
  post.posting = { ...(post.posting || {}), syncing: true };
  save();
  postChain = postChain
    .then(async () => {
      try {
        post.posting = await syncPost(post);
      } catch (e) {
        post.posting = { mode: post.posting?.mode, state: "error", at: post.schedule?.at || null, error: e.message.slice(0, 300), platforms: [], syncing: false };
      }
      save();
    })
    .catch((e) => console.error(e));
};

/** Ask Zernio how sent posts are doing (every few minutes, and when Anna presses Refresh). */
const refreshPosting = async () => {
  for (const p of getDb().posts) {
    if (!p.posting?.id || p.posting.syncing || isFinal(p.posting) || p.posting.state === "error") continue;
    try {
      p.posting = await refreshPost(p.posting);
    } catch (e) {
      console.warn("Posting check skipped:", e.message);
    }
  }
  save();
};
// The self-test copy does no background work (no posting checks, tidy-ups or beat analysis).
const SELFTEST = process.env.STUDIO_SELFTEST === "1";
if (!SELFTEST) setInterval(() => refreshPosting().catch(() => {}), 3 * 60 * 1000);

const PORT = Number(process.env.PORT || 3210);
const PLATFORMS = ["instagram", "facebook", "linkedin", "tiktok"];

/* ---------------- her logo ---------------- */
const LOGO_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };
const logoFile = () => {
  const f = getDb().settings.logo;
  return f && fs.existsSync(path.join(DATA, f)) ? path.join(DATA, f) : null;
};
/** The logo as a data URL for the renderer (so a new logo works without rebuilding anything). */
const logoData = () => {
  const f = logoFile();
  if (!f) return undefined;
  const type = Object.entries(LOGO_TYPES).find(([, ext]) => f.endsWith("." + ext))?.[0] || "image/png";
  return `data:${type};base64,${fs.readFileSync(f).toString("base64")}`;
};
const PENDING_STATES = ["queued", "rendering", "changing"];
const templateIds = new Set(library.templates.map((t) => t.id));
const photoFiles = { has: (f) => library.photos.some((p) => p.file === f) };

/* ---------------- work queue: one job at a time ---------------- */

let chain = Promise.resolve();
let busy = 0;
const enqueue = (job) => {
  busy++;
  chain = chain
    .then(job)
    .catch((e) => console.error(e))
    .finally(() => busy--);
};

const STYLE_KEYS = ["tone", "pace", "look", "sparkles", "design", "sfx", "sfxVolume", "withMusic"];
// Whole-reel designs. Each reel gets one; the server makes sure the same design never runs twice in a row.
const DESIGNS = ["bold", "notes", "editorial", "cinematic", "free"];
const cleanStyle = (src = {}) => {
  const out = {};
  if (["rose", "peach", "berry"].includes(src.tone)) out.tone = src.tone;
  if (["slow", "calm", "lively"].includes(src.pace)) out.pace = src.pace;
  if (["navy", "photo"].includes(src.look)) out.look = src.look;
  if (typeof src.sparkles === "boolean") out.sparkles = src.sparkles;
  if (DESIGNS.includes(src.design)) out.design = src.design;
  if (typeof src.sfx === "boolean") out.sfx = src.sfx;
  if (typeof src.withMusic === "boolean") out.withMusic = src.withMusic;
  if (Number.isFinite(src.sfxVolume)) out.sfxVolume = Math.max(0, Math.min(1.5, src.sfxVolume));
  return out;
};

/** Cinematic reels need footage (or a photo) behind every scene: fill the gaps from the library without repeats. */
const fillClips = (props) => {
  if (props.design !== "cinematic" || !Array.isArray(props.scenes)) return;
  const used = new Set(props.scenes.map((s) => s.clip).filter(Boolean));
  const pool = library.videos.map((v) => v.file).filter((f) => !used.has(f));
  let n = Math.floor(Math.random() * Math.max(1, pool.length));
  for (const s of props.scenes) {
    if (s.type === "outro" || s.clip || ["photo", "polaroid"].includes(s.type)) continue;
    if (pool.length) s.clip = pool[n++ % pool.length];
  }
};

/** The most recent reel's design, so the next one can differ. */
const lastDesign = (db) =>
  db.posts
    .filter((p) => p.template === "story-reel" && DESIGNS.includes(p.props?.design))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]?.props.design;

/** Give each new reel its design (her pick on the form, else the plan from her style), then footage and music by her style. */
const assignDesigns = (db, reels, fixed, plan = []) => {
  let prev = lastDesign(db);
  reels.forEach((p, i) => {
    let d = fixed || plan[i];
    if (!DESIGNS.includes(d)) d = planDesigns(1, prev)[0];
    p.props.design = d;
    if (getStyle().settings.footage !== "none") fillClips(p.props);
    applyFootage(p.props);
    if (p.props.withMusic !== false) p.props.music = pickMusic(p.props.music);
    prev = d;
  });
};
const kindOf = (template) => library.templates.find((t) => t.id === template)?.kind;

/** Make Claude's storyboard safe to render: known scene types, sensible lengths, real photos, an end card. */
const SCENE_TYPES = ["hook", "title", "number", "bars", "change", "line", "hearts", "quote", "list", "photo", "split", "polaroid", "card", "cta", "outro", "layout"];

/* Free layouts: Claude describes each scene from building blocks. Only known values get through, so a
   description can never break a render or step outside the brand (remotion/free.tsx draws it). */
const L = {
  palette: ["navy", "ink", "midnight", "cream", "white", "sand", "blush", "rose", "peach", "berry", "slate", "accent"],
  fonts: ["serif", "serif-italic", "sans", "sans-bold", "heavy", "hand", "label"],
  sizes: ["xs", "s", "m", "l", "xl", "xxl"],
  anims: ["rise", "fade", "type", "words", "letters", "lines", "slide-left", "slide-right", "scale", "blur", "drop", "none"],
  shapes: ["glow", "block", "line", "circle", "frame", "heart", "arc", "dots"],
  images: ["rect", "round", "circle", "arch", "polaroid"],
  regions: ["full", "top", "bottom", "left", "right", "frame"],
  transitions: ["fade", "slide-left", "slide-right", "slide-up", "slide-down", "wipe-left", "wipe-right", "wipe-up", "iris", "clock", "none"],
};
const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);
const cleanBox = (b) =>
  b && typeof b === "object"
    ? { x: num(b.x, 0, 100, 0), y: num(b.y, 0, 100, 40), w: num(b.w, 8, 100, 100), ...(b.h != null ? { h: num(b.h, 4, 100, 20) } : {}), ...(["top", "center", "bottom"].includes(b.anchor) ? { anchor: b.anchor } : {}) }
    : { x: 0, y: 40, w: 100 };
const cleanLayout = (s) => {
  const b = s.bg && typeof s.bg === "object" ? s.bg : {};
  const kind = pick(b.kind, ["color", "gradient", "photo", "clip"], "color");
  const bg = { kind, color: pick(b.color, L.palette, kind === "color" ? "navy" : "ink") };
  if (kind === "gradient") Object.assign(bg, { from: pick(b.from, L.palette, "midnight"), to: pick(b.to, L.palette, "ink"), angle: num(b.angle, 0, 360, 160) });
  if (kind === "photo" || kind === "clip") {
    const ok = kind === "photo" ? photoFiles.has(b.file) : videoFiles.has(b.file);
    if (ok) Object.assign(bg, { file: b.file, region: pick(b.region, L.regions, "full"), dim: num(b.dim, 0, 0.8, 0.35) });
    else bg.kind = "color";
  }
  if (["fade-bottom", "fade-top", "vignette"].includes(b.overlay)) bg.overlay = b.overlay;
  const els = [];
  for (const e of (Array.isArray(s.elements) ? s.elements : []).slice(0, 10)) {
    if (!e || typeof e !== "object") continue;
    const at = num(e.at, 0, 8, 0.3);
    if (e.kind === "text" && str(e.text, 160).trim()) {
      const t = { kind: "text", text: str(e.text, 160), font: pick(e.font, L.fonts, "serif"), size: L.sizes.includes(e.size) ? e.size : Number.isFinite(Number(e.size)) ? num(e.size, 24, 180, 78) : "l", box: cleanBox(e.box), anim: pick(e.anim, L.anims, "rise"), at };
      if (L.palette.includes(e.color)) t.color = e.color;
      if (["left", "center", "right"].includes(e.align)) t.align = e.align;
      if (e.highlight) t.highlight = str(e.highlight, 40);
      if (["underline", "marker"].includes(e.mark)) t.mark = e.mark;
      if (L.palette.includes(e.chip)) t.chip = e.chip;
      if (L.palette.includes(e.accentColor)) t.accentColor = e.accentColor;
      if (e.maxLines != null) t.maxLines = num(e.maxLines, 1, 10, 5);
      if (e.out != null) t.out = num(e.out, 0, 8, 8);
      els.push(t);
    } else if (e.kind === "shape" && L.shapes.includes(e.shape)) {
      els.push({ kind: "shape", shape: e.shape, color: pick(e.color, L.palette, "accent"), box: cleanBox(e.box), anim: pick(e.anim, ["draw", "fade", "scale"], "draw"), at, opacity: num(e.opacity, 0.05, 1, 1), ...(e.weight != null ? { weight: num(e.weight, 1, 12, 4) } : {}), ...(["left", "right", "top", "bottom"].includes(e.from) ? { from: e.from } : {}), ...(e.radius != null ? { radius: num(e.radius, 0, 80, 0) } : {}) });
    } else if (e.kind === "image" && photoFiles.has(e.file)) {
      els.push({ kind: "image", file: e.file, shape: pick(e.shape, L.images, "round"), box: cleanBox(e.box), anim: pick(e.anim, L.anims, "rise"), at, tilt: num(e.tilt, -10, 10, 0), ...(e.caption ? { caption: str(e.caption, 30) } : {}), ...(e.shadow ? { shadow: true } : {}) });
    } else if (e.kind === "button" && str(e.text, 40).trim()) {
      els.push({ kind: "button", text: str(e.text, 40), color: pick(e.color, L.palette, "accent"), box: cleanBox(e.box), at, ...(["left", "center", "right"].includes(e.align) ? { align: e.align } : {}) });
    } else if (e.kind === "counter" && /\d/.test(String(e.value ?? ""))) {
      els.push({ kind: "counter", value: str(e.value, 16), unit: str(e.unit, 16), font: pick(e.font, L.fonts, "heavy"), size: L.sizes.includes(e.size) ? e.size : Number.isFinite(Number(e.size)) ? num(e.size, 60, 300, 220) : 220, color: pick(e.color, L.palette, "accent"), box: cleanBox(e.box), at, ...(["left", "center", "right"].includes(e.align) ? { align: e.align } : {}) });
    } else if (e.kind === "logo") {
      els.push({ kind: "logo", box: cleanBox(e.box), at, ...(["left", "center"].includes(e.align) ? { align: e.align } : {}) });
    }
  }
  if (!els.some((e) => ["text", "button", "counter"].includes(e.kind))) return null; // nothing to read: drop it
  return { type: "layout", bg, elements: els, duration: num(s.duration, 2.5, 8, 4), transition: pick(s.transition, L.transitions, "fade") };
};
const videoFiles = { has: (f) => library.videos.some((v) => v.file === f) };
const musicFiles = new Set(library.music.map((m) => m.file));
const str = (v, n = 120) => (v == null ? "" : String(v).slice(0, n));
const cleanScenes = (scenes) => {
  const out = [];
  for (const s of Array.isArray(scenes) ? scenes : []) {
    if (!s || !SCENE_TYPES.includes(s.type) || s.type === "outro") continue;
    if (s.type === "layout") {
      const l = cleanLayout(s);
      if (l) out.push(l);
      continue;
    }
    const c = { type: s.type };
    if (["fade", "slide", "wipe"].includes(s.transition)) c.transition = s.transition;
    if (s.clip && videoFiles.has(s.clip) && !["bars", "line", "hearts", "number", "polaroid", "hook", "change"].includes(s.type)) c.clip = s.clip;
    if (["underline", "circle", "highlight"].includes(s.mark)) c.mark = s.mark;
    // gentle hand-drawn doodles (Bold design only, never on charts or the hook)
    if (["hearts", "sparkle", "arrow", "rings"].includes(s.doodle) && ["title", "quote", "card", "cta", "photo", "list", "split", "polaroid"].includes(s.type)) c.doodle = s.doodle;
    if (["title", "quote", "photo"].includes(s.type) && ["editorial", "poster", "caption", "handwritten", "sticker", "frame", "bold"].includes(s.look)) c.look = s.look;
    // Light backgrounds only where the text switches to dark ink (styled text, paper cards, calls to action).
    if (["cream", "blush"].includes(s.bg) && ((["title", "quote"].includes(s.type) && c.look && c.look !== "editorial") || ["card", "cta"].includes(s.type))) c.bg = s.bg;
    // Solid brand colours: navy works everywhere; berry only where the colours stay readable.
    if (s.bg === "navy" && !["photo", "polaroid", "hook", "change"].includes(s.type)) c.bg = "navy";
    if (s.bg === "berry" && ((["title", "quote"].includes(s.type) && c.look === "bold") || ["number", "cta"].includes(s.type))) c.bg = "berry";
    if (c.bg) delete c.clip;
    for (const k of ["kicker", "text", "accent", "lead", "value", "unit", "label", "title", "caption", "topLabel", "top", "bottomLabel", "bottom", "button"])
      if (s[k] != null && s[k] !== "") c[k] = str(s[k]);
    if (s.photo && photoFiles.has(s.photo)) c.photo = s.photo;
    if ((s.type === "photo" || s.type === "polaroid") && !c.photo) c.photo = library.photos[out.length % library.photos.length].file;
    if (s.type === "list") c.items = (Array.isArray(s.items) ? s.items : []).map((x) => str(x, 80)).filter(Boolean).slice(0, 4);
    if (s.type === "bars") c.bars = (Array.isArray(s.bars) ? s.bars : []).map((b) => ({ label: str(b.label, 40), value: Number(b.value) || 0 })).slice(0, 4);
    if (s.type === "line" || s.type === "change") c.points = (Array.isArray(s.points) ? s.points : []).map((p) => ({ label: str(p.label, 20), value: str(p.value, 12) })).slice(0, 6);
    if (s.type === "hearts") {
      c.total = Math.max(2, Math.min(10, Number(s.total) || 10));
      c.filled = Math.max(0, Math.min(c.total, Number(s.filled) || 1));
    }
    const ok =
      (c.type === "title" && c.text) || (c.type === "quote" && c.text) || (c.type === "photo" && c.text) ||
      (c.type === "list" && c.title && c.items.length >= 2) || (c.type === "split" && c.top && c.bottom) ||
      (c.type === "number" && c.value) || (c.type === "bars" && c.bars.length >= 2) || (c.type === "line" && c.points.length >= 2) ||
      (c.type === "hearts" && c.lead) || (c.type === "polaroid" && c.caption) || (c.type === "card" && c.text) ||
      (c.type === "hook" && c.text) || (c.type === "cta" && c.text) ||
      (c.type === "change" && c.points.length >= 2 && c.points.every((p) => Number.isFinite(Number(p.value))));
    if (ok) out.push(c);
  }
  let doodles = 0;
  for (const c of out) if (c.doodle && ++doodles > 2) delete c.doodle;
  const end = (Array.isArray(scenes) ? scenes : []).find((s) => s?.type === "outro");
  return [...out.slice(0, 6), { type: "outro", ...(end?.line ? { line: str(end.line, 60) } : {}) }];
};

const cleanPost = (raw) => {
  const template = templateIds.has(raw.template) ? raw.template : null;
  if (!template) throw new Error(`Unknown template "${raw.template}"`);
  const props = { ...(raw.props || {}) };
  for (const k of STYLE_KEYS) delete props[k];
  Object.assign(props, cleanStyle(raw.props));
  if ("photo" in props && !photoFiles.has(props.photo)) props.photo = library.photos[0].file;
  if (template === "story-reel") {
    props.scenes = cleanScenes(props.scenes);
    fillClips(props);
    props.source = String(props.source || "").slice(0, 120);
    // "" (not undefined) so the reel's default music doesn't sneak back in
    if (props.withMusic === false) props.music = "";
    else if (!musicFiles.has(props.music)) props.music = library.music.length ? library.music[Math.floor(Math.random() * library.music.length)].file : undefined;
    delete props.photos;
    delete props.photo;
  } else if (kindOf(template) === "reel") {
    const list = [...(Array.isArray(props.photos) ? props.photos : []), props.photo].filter((f) => photoFiles.has(f));
    props.photos = [...new Set(list)].slice(0, 4);
    if (!props.photos.length) props.photos = [library.photos[0].file];
    delete props.photo;
  }
  if (template === "carousel") {
    props.items = (Array.isArray(props.items) ? props.items : [])
      .map((it) => ({ title: str(it?.title, 60), body: str(it?.body, 220) }))
      .filter((it) => it.title)
      .slice(0, 6);
    if (props.items.length < 2) throw new Error("A carousel needs at least 2 slides");
    delete props.page;
  }
  if (template === "testimonial-card") {
    // Only real testimonials, quoted exactly (Claude may shorten with "…").
    const norm = (t) => String(t || "").toLowerCase().replace(/[“”"'‘’]/g, "").replace(/[^a-z0-9…. ]+/g, " ").replace(/\s+/g, " ").trim();
    const parts = norm(props.quote).split(/…|\.\.\./).map((x) => x.trim().replace(/^\.+|\.+$/g, "").trim()).filter((x) => x.length > 3);
    const t = getBusiness().testimonials.find((x) => (raw.props?.testimonialId && x.id === raw.props.testimonialId) || (parts.length && parts.every((pt) => norm(x.quote).includes(pt))));
    if (!t || !parts.length || !parts.every((pt) => norm(t.quote).includes(pt))) throw new Error("Testimonial didn't match one of Anna's real ones");
    props.who = t.who || "a client";
    props.testimonialId = t.id;
  }
  const platforms = (raw.platforms || []).filter((p) => PLATFORMS.includes(p));
  const captions = {};
  for (const p of platforms) captions[p] = String(raw.captions?.[p] || "");
  return { template, props, platforms: platforms.length ? platforms : ["instagram"], captions };
};

const renderInto = async (post, doneStatus = "review") => {
  post.status = "rendering";
  post.progress = 0;
  save();
  const old = post.media;
  try {
    post.media = await renderPost(post, (p) => (post.progress = p), { logo: logoData() });
    if (old && old.file !== post.media.file) removeMedia(old);
    post.status = doneStatus;
    post.error = null;
    if (doneStatus === "approved" && post.posting) setTimeout(() => queueSync(post), 0);
  } catch (e) {
    post.status = "failed";
    post.error = `Couldn't render: ${e.message}`.slice(0, 400);
  }
  post.progress = null;
  save();
};

const runBatch = (batch, req) =>
  enqueue(async () => {
    const db = getDb();
    try {
      const fixed = cleanStyle(req.style).design || (req.inspiration ? "free" : undefined);
      const plan = fixed ? [] : planDesigns(req.count, lastDesign(db));
      const feels = FEEL_NAMES[req.style?.feel] ? Array(req.count).fill(req.style.feel) : planFeels(req.count);
      const reply = await askClaude(generatePrompt({ ...req, designs: fixed ? Array(req.count).fill(fixed) : plan, feels }));
      const raw = Array.isArray(reply) ? reply : reply.posts || [];
      const made = [];
      for (const [i, r] of raw.slice(0, req.count).entries()) {
        try {
          const kind0 = kindOf(r.template);
          // her choices on the form win; everything left on "My style" comes from what she's taught the studio
          const style = cleanStyle(req.style);
          const tone = style.tone || pickTone();
          const c = cleanPost({ ...r, props: { ...(r.props || {}), ...(kind0 === "reel" ? { ...renderStyle(), ...style, tone } : { tone }) } });
          const kind = kindOf(c.template);
          made.push({
            id: newId(),
            batchId: batch.id,
            createdAt: new Date().toISOString(),
            pillar: getPillars()[r.pillar] ? r.pillar : "quote",
            kind,
            ...c,
            statId: r.statId || null,
            feel: feels[i] || null,
            status: "queued",
            version: 1,
            notes: [],
            media: null,
            schedule: null,
          });
        } catch (e) {
          console.warn("Skipped a post:", e.message);
        }
      }
      if (!made.length) throw new Error("Claude didn't return any usable posts. Try again.");
      assignDesigns(db, made.filter((p) => p.template === "story-reel"), fixed, plan);
      for (const p of made) if (p.props.testimonialId) markTestimonialUsed(p.props.testimonialId);
      db.posts.push(...made);
      batch.postIds = made.map((p) => p.id);
      batch.status = "rendering";
      save();
      // Images first so Anna sees something quickly, reels after.
      for (const p of [...made].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "image" ? -1 : 1))) await renderInto(p);
      batch.status = "done";
    } catch (e) {
      batch.status = "failed";
      batch.error = e.message;
    }
    save();
  });

/* ---------------- http helpers ---------------- */

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
};

const serveFile = (res, base, rel, req) => {
  const file = path.resolve(base, "." + path.sep + decodeURIComponent(rel));
  if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: "Not found" });
  const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
  const size = fs.statSync(file).size;
  const range = req.headers.range;
  if (range && (type === "video/mp4" || type === "audio/mpeg")) {
    const [s, e] = range.replace("bytes=", "").split("-");
    const start = Number(s);
    const end = e ? Number(e) : size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
  fs.createReadStream(file).pipe(res);
};

const readBody = (req) =>
  new Promise((resolve) => {
    // collect the raw bytes first, so a character split across two chunks (£, emoji) isn't garbled
    const chunks = [];
    req.on("data", (d) => chunks.push(d));
    req.on("end", () => {
      const b = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(b ? JSON.parse(b) : {});
      } catch {
        resolve({});
      }
    });
  });

/* ---------------- routes ---------------- */

const api = async (req, res, url) => {
  const db = getDb();
  const parts = url.pathname.split("/").filter(Boolean); // ["api", ...]
  // Her photos and videos arrive as raw files (not JSON), so they're handled before the body is read.
  if (req.method === "POST" && parts[1] === "mine") {
    const kind = req.headers["x-kind"] === "video" ? "video" : "photo";
    const max = kind === "video" ? 600 * 1024 * 1024 : 30 * 1024 * 1024;
    if (Number(req.headers["content-length"] || 0) > max) return send(res, 400, { error: kind === "video" ? "That video is over 600 MB. Try a shorter clip." : "That photo is too big." });
    const tmp = path.join(TMP, `up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    try {
      await new Promise((resolve, reject) => {
        const out = fs.createWriteStream(tmp);
        let size = 0;
        req.on("data", (d) => {
          size += d.length;
          if (size > max) {
            req.destroy();
            reject(new Error("too big"));
          }
        });
        req.pipe(out);
        out.on("finish", resolve);
        out.on("error", reject);
        req.on("error", reject);
      });
      const name = decodeURIComponent(String(req.headers["x-name"] || ""));
      const use = req.headers["x-use"] === "inspiration" ? "inspiration" : undefined;
      const m = kind === "video" ? await addVideo(tmp, { name, use }) : await addPhoto(tmp, { name, use, width: Number(req.headers["x-width"]), height: Number(req.headers["x-height"]) });
      return send(res, 200, { item: m });
    } catch (e) {
      fs.rmSync(tmp, { force: true });
      return send(res, 400, { error: "That upload didn't work. Please try again." });
    }
  }
  const body = ["POST", "PUT"].includes(req.method) ? await readBody(req) : {};

  if (req.method === "PUT" && parts[1] === "business") return send(res, 200, { business: setBusiness(body) });

  // Help & changes: Anna asks, her Claude changes the studio (snapshot, change, self-test, keep or put back)
  if (req.method === "POST" && parts[1] === "changes" && !parts[2]) {
    try {
      return send(res, 200, { change: requestChange(body.request, { queue: enqueue, restart }), changes: getChanges().slice(-30) });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }
  if (req.method === "POST" && parts[1] === "changes" && parts[2] && parts[3] === "undo") {
    try {
      return send(res, 200, { change: undoCodeChange(parts[2], { restart }), changes: getChanges().slice(-30) });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  if (req.method === "PUT" && parts[1] === "mine" && parts[2]) {
    const m = setDescription(parts[2], body.describes, body.borrow);
    return m ? send(res, 200, { item: m }) : send(res, 404, { error: "Not found" });
  }
  if (req.method === "DELETE" && parts[1] === "mine" && parts[2]) {
    const m = getMine().find((x) => x.id === parts[2]);
    if (!m) return send(res, 404, { error: "Not found" });
    const used = db.posts.filter((p) => JSON.stringify(p.props || {}).includes(m.file)).length;
    removeMine(parts[2]);
    return send(res, 200, { ok: true, used });
  }

  if (req.method === "GET" && parts[1] === "state") {
    return send(res, 200, {
      posts: db.posts,
      batches: db.batches.slice(-20),
      settings: db.settings,
      voice: getVoice(),
      style: getStyle(),
      logo: Boolean(logoFile()),
      posting: { ...publicConfig(), igMusic: igMusicReady() },
      mine: getMine(),
      business: getBusiness(),
      changes: getChanges().slice(-30),
      health: health({ posting: publicConfig() }),
      startedAt: STARTED_AT,
      supervised: process.env.STUDIO_SUPERVISED === "1",
      pillars: getPillars(),
      customPillars: db.settings.customPillars,
      photos: library.photos,
      videos: library.videos,
      music: library.music,
      templates: library.templates,
      claude: Boolean(findClaude()),
      busy: busy > 0,
    });
  }

  if (req.method === "POST" && parts[1] === "generate") {
    const count = Math.max(1, Math.min(10, Number(body.count) || 3));
    const format = ["images", "reels", "mix"].includes(body.format) ? body.format : "mix";
    const mix = (body.mix || []).filter((m) => getPillars()[m]);
    if (!mix.length) return send(res, 400, { error: "Pick at least one type of post." });
    if (mix.length === 1 && mix[0] === "client" && !String(body.clientBrief || "").trim())
      return send(res, 400, { error: "Tell me about your client first." });
    if (mix.includes("event") && !String(body.eventBrief || "").trim()) return send(res, 400, { error: "Tell me about your event first: what, when and where." });
    if (mix.includes("testimonial") && !getBusiness().testimonials.length) return send(res, 400, { error: "Add a client's kind words on the My business page first." });
    const batch = { id: newId(), createdAt: new Date().toISOString(), status: "working", request: { count, format, mix, topic: body.topic || "" }, postIds: [] };
    db.batches.push(batch);
    save();
    runBatch(batch, { count, format, mix, topic: String(body.topic || "").slice(0, 300), clientBrief: String(body.clientBrief || "").slice(0, 1000), eventBrief: String(body.eventBrief || "").slice(0, 1000), style: body.style || {}, inspiration: getInspiration().some((m) => m.id === body.inspiration) ? body.inspiration : null });
    return send(res, 200, { batch });
  }

  if (req.method === "POST" && parts[1] === "pillars") {
    const label = String(body.label || "").trim().slice(0, 60);
    if (!label) return send(res, 400, { error: "Type what you'd like to add." });
    const list = db.settings.customPillars;
    if (list.some((c) => c.label.toLowerCase() === label.toLowerCase())) return send(res, 400, { error: "You already have that one." });
    const id = "my-" + (label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || newId());
    list.push({ id: list.some((c) => c.id === id) ? `${id}-${newId()}` : id, label });
    save();
    return send(res, 200, { customPillars: list });
  }
  if (req.method === "DELETE" && parts[1] === "pillars" && parts[2]) {
    db.settings.customPillars = db.settings.customPillars.filter((c) => c.id !== parts[2]);
    save();
    return send(res, 200, { customPillars: db.settings.customPillars });
  }

  // Anna talks to the studio (speech is transcribed in her browser).
  if (req.method === "POST" && parts[1] === "talk") {
    const said = String(body.text || "").trim().slice(0, 6000);
    if (!said) return send(res, 400, { error: "I didn't catch anything. Try again?" });
    try {
      const r = await askClaude(talkPrompt(said), { timeoutMs: 3 * 60 * 1000 });
      const added = [];
      for (const n of r.notes || []) {
        const note = addNote(VOICE_KINDS.includes(n.kind) ? n.kind : "like", n.text, said.slice(0, 200));
        if (note) added.push(note);
      }
      const entry = applyChanges(r.changes, { from: "talk", said });
      const reply = String(r.reply || (added.length || entry ? "Thank you, I've noted that." : "Thank you. Nothing new to note this time.")).slice(0, 500);
      logTalk({ said, reply, added: added.map((a) => a.id), entry: entry?.id || null });
      maybeTidy();
      return send(res, 200, { reply, added, entry, voice: getVoice(), style: getStyle() });
    } catch (e) {
      return send(res, 500, { error: e.message });
    }
  }
  if (req.method === "POST" && parts[1] === "voice" && !parts[2]) {
    const note = addNote(VOICE_KINDS.includes(body.kind) ? body.kind : "like", body.text, "Added by hand");
    if (!note) return send(res, 400, { error: "That's empty or already noted." });
    return send(res, 200, { voice: getVoice() });
  }
  if (req.method === "POST" && parts[1] === "voice" && parts[2] === "tidy") {
    try {
      const t = await tidyVoice();
      return send(res, 200, { tidy: t, voice: getVoice() });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }
  if (req.method === "POST" && parts[1] === "voice" && parts[2] === "untidy") {
    if (!undoTidy()) return send(res, 400, { error: "There's nothing to undo." });
    return send(res, 200, { voice: getVoice() });
  }
  if (req.method === "DELETE" && parts[1] === "voice" && parts[2]) {
    removeNote(parts[2]);
    return send(res, 200, { voice: getVoice() });
  }

  // Instagram licensed music: search (or trending when q is empty)
  if (req.method === "GET" && parts[1] === "igmusic") {
    try {
      return send(res, 200, await searchIgMusic(String(url.searchParams.get("q") || "").slice(0, 80)));
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  // Auto-posting settings (Zernio)
  if (req.method === "PUT" && parts[1] === "posting") {
    const before = publicConfig().mode;
    try {
      const cfgNow = setConfig(body);
      // Switching mode: re-send approved posts that haven't gone out yet, in the new mode (never past ones).
      if (cfgNow.mode !== before)
        for (const p of db.posts)
          if (p.status === "approved" && p.schedule?.at && new Date(p.schedule.at) > new Date() && p.posting?.state !== "published") queueSync(p);
      return send(res, 200, { posting: cfgNow });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }
  if (req.method === "POST" && parts[1] === "posting" && parts[2] === "check") {
    try {
      return send(res, 200, { posting: await checkConnection() });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }
  if (req.method === "POST" && parts[1] === "posting" && parts[2] === "refresh") {
    await refreshPosting();
    return send(res, 200, { ok: true });
  }

  // Her logo: upload (as a data URL from the browser), remove, or show it
  if (req.method === "POST" && parts[1] === "logo") {
    const m = /^data:([a-z+/]+);base64,(.+)$/i.exec(String(body.dataUrl || ""));
    if (!m || !LOGO_TYPES[m[1]]) return send(res, 400, { error: "Please choose a PNG, JPG, WebP or SVG image." });
    const buf = Buffer.from(m[2], "base64");
    if (buf.length > 4 * 1024 * 1024) return send(res, 400, { error: "That image is over 4 MB. Please use a smaller one." });
    const old = logoFile();
    if (old) fs.rmSync(old, { force: true });
    const name = `logo-${Date.now()}.${LOGO_TYPES[m[1]]}`;
    fs.writeFileSync(path.join(DATA, name), buf);
    db.settings.logo = name;
    save();
    return send(res, 200, { logo: true });
  }
  if (req.method === "DELETE" && parts[1] === "logo") {
    const old = logoFile();
    if (old) fs.rmSync(old, { force: true });
    db.settings.logo = null;
    save();
    return send(res, 200, { logo: false });
  }
  if (req.method === "GET" && parts[1] === "logo") {
    const f = logoFile();
    if (!f) return send(res, 404, { error: "No logo yet" });
    return serveFile(res, DATA, path.basename(f), req);
  }

  // My style: set one thing, undo a change, start again
  if (req.method === "PUT" && parts[1] === "style") {
    setDirect(String(body.setting || ""), body.to);
    return send(res, 200, { style: getStyle() });
  }
  if (req.method === "POST" && parts[1] === "style" && parts[2] === "undo") {
    if (!undoChange(String(body.entry || ""), body.index)) return send(res, 404, { error: "That change isn't there any more." });
    return send(res, 200, { style: getStyle() });
  }
  if (req.method === "POST" && parts[1] === "style" && parts[2] === "reset") {
    resetStyle();
    return send(res, 200, { style: getStyle() });
  }

  if (req.method === "PUT" && parts[1] === "settings") {
    const slots = {};
    for (const p of PLATFORMS)
      slots[p] = (body.slots?.[p] || [])
        .map((s) => ({ day: Number(s.day), time: /^\d{2}:\d{2}$/.test(s.time) ? s.time : "19:00" }))
        .filter((s) => s.day >= 0 && s.day <= 6);
    db.settings.slots = slots;
    save();
    return send(res, 200, { settings: db.settings });
  }

  if (parts[1] === "posts" && parts[2]) {
    const post = findPost(parts[2]);
    if (!post) return send(res, 404, { error: "Post not found" });
    const action = parts[3];

    if (req.method === "POST" && action === "approve") {
      if (Array.isArray(body.platforms)) post.platforms = body.platforms.filter((p) => PLATFORMS.includes(p));
      if (body.captions) for (const p of post.platforms) post.captions[p] = String(body.captions[p] ?? post.captions[p] ?? "");
      post.status = "approved";
      post.approvedAt = new Date().toISOString();
      post.schedule = assignSlot(post);
      save();
      if (!post.feedback) nudge(post, +1, 0.5, "approve");
      queueSync(post);
      return send(res, 200, { post });
    }

    // Anna says what she thinks of this post: it shapes the NEXT posts, this one stays as it is.
    if (req.method === "POST" && action === "feedback") {
      const liked = body.liked === true ? true : body.liked === false ? false : null;
      const said = String(body.text || "").trim().slice(0, 3000);
      if (liked === null && !said) return send(res, 400, { error: "Tap a thumb or tell me what you think." });
      // a thumb already counted for this post isn't counted again when she adds her reasons
      const counted = post.feedback && post.feedback.liked === liked && liked !== null;
      post.feedback = { liked, text: said, at: new Date().toISOString() };
      save();
      if (!said) {
        if (!counted) nudge(post, liked ? 1 : -1, 1, "thumb");
        return send(res, 200, { reply: liked ? "Lovely, I'll make more like this." : "Noted, I'll make fewer like this.", entry: null, added: [], style: getStyle(), post });
      }
      try {
        const r = await askClaude(feedbackPrompt(post, liked, said), { timeoutMs: 3 * 60 * 1000 });
        if (liked !== null && !counted) nudge(post, liked ? 1 : -1, 0.5, "thumb");
        const added = [];
        for (const n of r.notes || []) {
          const note = addNote(["like", "avoid", "rule"].includes(n.kind) ? n.kind : "like", n.text, said.slice(0, 200));
          if (note) added.push(note);
        }
        const entry = applyChanges(r.changes, { from: "feedback", said, postId: post.id, notes: added.map((a) => a.id) });
        post.feedback.entry = entry?.id || null;
        save();
        const reply = String(r.reply || "Thank you, I'll keep that in mind.").slice(0, 400);
        return send(res, 200, { reply, entry, added, style: getStyle(), voice: getVoice(), post });
      } catch (e) {
        return send(res, 500, { error: e.message });
      }
    }

    if (req.method === "POST" && action === "reject") {
      post.status = "rejected";
      post.rejectReason = String(body.reason || "").slice(0, 500);
      post.schedule = null;
      save();
      if (!post.feedback) nudge(post, -1, 0.5, "skip");
      if (post.rejectReason)
        enqueue(async () => {
          try {
            const r = await askClaude(feedbackPrompt(post, false, post.rejectReason));
            const added = (r.notes || []).map((n) => addNote(["like", "avoid", "rule"].includes(n.kind) ? n.kind : "avoid", n.text, post.rejectReason)).filter(Boolean);
            applyChanges(r.changes, { from: "skip", said: post.rejectReason, postId: post.id, notes: added.map((a) => a.id) });
          } catch (e) {
            console.warn("Lesson skipped:", e.message);
          }
        });
      return send(res, 200, { post });
    }

    if (req.method === "POST" && action === "restore") {
      post.status = "review";
      post.schedule = null;
      save();
      if (post.posting) queueSync(post);
      return send(res, 200, { post });
    }

    if (req.method === "POST" && action === "change") {
      const note = String(body.note || "").trim().slice(0, 800);
      if (!note) return send(res, 400, { error: "Say what you'd like changed." });
      post.notes.push({ at: new Date().toISOString(), text: note });
      post.status = "changing";
      post.schedule = null;
      save();
      enqueue(async () => {
        try {
          const r = await askClaude(revisePrompt(post, note));
          const keepStyle = cleanStyle(post.props);
          const c = cleanPost({ ...r, template: r.template || post.template, props: { ...keepStyle, ...(r.props || {}) } });
          Object.assign(post, c, { kind: kindOf(c.template) });
          if (FEEL_NAMES[r.feel]) post.feel = r.feel;
          post.version += 1;
          keepLesson(r.lesson, note);
          applyChanges(r.changes, { from: "change", said: note, postId: post.id });
          await renderInto(post);
        } catch (e) {
          post.status = "failed";
          post.error = e.message;
          save();
        }
      });
      return send(res, 200, { post });
    }

    if (req.method === "POST" && action === "retry") {
      if (post.status !== "failed") return send(res, 400, { error: "Nothing to retry." });
      post.status = "queued";
      save();
      enqueue(() => renderInto(post));
      return send(res, 200, { post });
    }

    // Direct edits from the studio editor: no Claude, just re-render.
    if (req.method === "PUT" && action === "props") {
      if (PENDING_STATES.includes(post.status)) return send(res, 400, { error: "This post is still being made." });
      const allowed = new Set([...Object.keys(library.templates.find((t) => t.id === post.template)?.props || {}), "photo", "photos"]);
      const next = { ...post.props };
      for (const [k, v] of Object.entries(body.props || {})) if (allowed.has(k)) next[k] = v;
      for (const k of STYLE_KEYS) delete next[k];
      Object.assign(next, cleanStyle({ ...post.props, ...body.props }));
      if (body.props && "sparkles" in body.props && typeof body.props.sparkles === "boolean") next.sparkles = body.props.sparkles;
      const c = cleanPost({ template: post.template, props: next, platforms: post.platforms, captions: post.captions });
      post.props = c.props;
      post.version += 1;
      const back = post.status === "approved" ? "approved" : "review";
      post.status = "queued";
      save();
      enqueue(() => renderInto(post, back));
      return send(res, 200, { post });
    }

    if (req.method === "POST" && action === "send") {
      if (post.posting?.state === "published") return send(res, 400, { error: "This post has already gone out." });
      if (post.status !== "approved") return send(res, 400, { error: "Approve the post first." });
      if (!post.schedule?.at) return send(res, 400, { error: "Give it a posting time first." });
      queueSync(post);
      return send(res, 200, { post });
    }

    // Instagram music for this reel: Claude suggests searches that fit it, then the first search runs.
    if (req.method === "POST" && action === "igmusic" && parts[4] === "suggest") {
      if (post.kind !== "reel") return send(res, 400, { error: "Instagram music is for reels." });
      try {
        let queries = post.igSuggest?.queries;
        if (!queries?.length) {
          const r = await askClaude(musicSearchPrompt(post), { timeoutMs: 2 * 60 * 1000 });
          queries = (Array.isArray(r.queries) ? r.queries : []).map((q) => String(q).trim().slice(0, 40)).filter(Boolean).slice(0, 4);
          if (!queries.length) queries = ["romantic piano", "soft acoustic", "hopeful", "calm love song"];
          post.igSuggest = { queries, at: new Date().toISOString() };
          save();
        }
        return send(res, 200, { queries, ...(await searchIgMusic(queries[0])) });
      } catch (e) {
        return send(res, 400, { error: e.message });
      }
    }
    // Choose (or remove) the Instagram track. It's added by Instagram when the reel is published.
    if (req.method === "PUT" && action === "igmusic") {
      if (post.kind !== "reel") return send(res, 400, { error: "Instagram music is for reels." });
      const t = body.track;
      post.igMusic = t?.id
        ? {
            id: String(t.id).slice(0, 60),
            title: String(t.title || "").slice(0, 120),
            artist: String(t.artist || "").slice(0, 120),
            cover: typeof t.cover === "string" && /^https?:/.test(t.cover) ? t.cover : null,
            preview: typeof t.preview === "string" ? t.preview.slice(0, 2000) : null,
            link: typeof t.link === "string" && /^https?:/.test(t.link) ? t.link : null,
            durationMs: Number(t.durationMs) || null,
            chosenAt: new Date().toISOString(),
          }
        : null;
      if (post.igMusic && !post.platforms.includes("instagram")) post.platforms.push("instagram");
      save();
      if (post.status === "approved" && post.posting) queueSync(post);
      return send(res, 200, { post });
    }

    // Download the finished post. sound=0 gives a silent copy of a reel, so she can add platform music herself.
    if (req.method === "GET" && action === "download") {
      if (!post.media?.file) return send(res, 400, { error: "This post isn't ready yet." });
      let file = post.media.file;
      const page = Number(url.searchParams.get("page"));
      if (post.media.files && page >= 1 && page <= post.media.files.length) file = post.media.files[page - 1];
      const silent = url.searchParams.get("sound") === "0" && file.endsWith(".mp4");
      if (silent) {
        const out = file.replace(/\.mp4$/, "-silent.mp4");
        if (!fs.existsSync(path.join(MEDIA, out))) {
          try {
            await new Promise((resolve, reject) =>
              execFile(ffmpegPath(), ["-y", "-i", path.join(MEDIA, file), "-an", "-c:v", "copy", path.join(MEDIA, out)], { windowsHide: true }, (e) => (e ? reject(e) : resolve())),
            );
          } catch (e) {
            return send(res, 500, { error: "Couldn't make a copy without sound." });
          }
        }
        file = out;
      }
      const ext = path.extname(file);
      res.writeHead(200, {
        "Content-Type": ext === ".mp4" ? "video/mp4" : "image/png",
        "Content-Length": fs.statSync(path.join(MEDIA, file)).size,
        "Content-Disposition": `attachment; filename="sparked-${post.pillar || "post"}-${post.id}${post.media.files && page ? `-slide-${page}` : ""}${silent ? "-no-sound" : ""}${ext}"`,
      });
      return fs.createReadStream(path.join(MEDIA, file)).pipe(res);
    }

    if (req.method === "PUT" && action === "captions") {
      for (const p of PLATFORMS) if (typeof body.captions?.[p] === "string") post.captions[p] = body.captions[p];
      if (Array.isArray(body.platforms)) post.platforms = body.platforms.filter((p) => PLATFORMS.includes(p));
      save();
      if (post.status === "approved" && post.posting) queueSync(post);
      return send(res, 200, { post });
    }

    if (req.method === "PUT" && action === "schedule") {
      if (post.status !== "approved") return send(res, 400, { error: "Approve the post first." });
      if (body.at === null) post.schedule = null;
      else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(body.at)) post.schedule = { at: body.at, platforms: post.platforms };
      else if (body.auto) post.schedule = assignSlot(post);
      save();
      queueSync(post);
      return send(res, 200, { post });
    }

    if (req.method === "DELETE" && !action) {
      if (post.posting?.id) await cancelRemote(post.posting).catch((e) => console.warn("Couldn't take it back from Zernio:", e.message));
      removeMedia(post.media);
      db.posts = db.posts.filter((p) => p.id !== post.id);
      save();
      return send(res, 200, { ok: true });
    }
  }

  return send(res, 404, { error: "Unknown request" });
};

/** The ffmpeg that comes with Remotion (used to make silent copies). */
const ffmpegPath = () => {
  const dir = path.join(ROOT, "node_modules", "@remotion");
  try {
    for (const d of fs.readdirSync(dir).filter((x) => x.startsWith("compositor-"))) {
      for (const name of ["ffmpeg.exe", "ffmpeg"]) if (fs.existsSync(path.join(dir, d, name))) return path.join(dir, d, name);
    }
  } catch {}
  return "ffmpeg";
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    if (url.pathname.startsWith("/media/")) return serveFile(res, MEDIA, url.pathname.slice(7), req);
    if (url.pathname.startsWith("/photos/")) return serveFile(res, path.join(PUBLIC, "photos"), url.pathname.slice(8), req);
    if (url.pathname.startsWith("/music/")) return serveFile(res, path.join(PUBLIC, "music"), url.pathname.slice(7), req);
    if (url.pathname.startsWith("/videos/")) return serveFile(res, path.join(PUBLIC, "videos"), url.pathname.slice(8), req);
    return serveFile(res, APP, url.pathname === "/" ? "index.html" : url.pathname.slice(1), req);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: e.message });
  }
});

// Only this computer can open the studio.
server.listen(PORT, "127.0.0.1", () => {
  const link = `http://localhost:${PORT}`;
  console.log(`\n  Sparked Studio is running at ${link}\n  Keep this window open while you use it.\n`);
  if (!findClaude()) console.log("  Warning: Claude isn't installed or signed in on this computer.\n");
  if (process.env.OPEN !== "0") {
    const cmd = process.platform === "win32" ? `start "" "${link}"` : process.platform === "darwin" ? `open ${link}` : `xdg-open ${link}`;
    exec(cmd);
  }
  if (SELFTEST) return;
  const daily = () => {
    try {
      backup();
      if (cleanUp(getDb(), removeMedia)) save();
    } catch (e) {
      console.warn("Backup skipped:", e.message);
    }
  };
  daily();
  setInterval(daily, 24 * 3600 * 1000);
  // Any music track added since last time gets its beat found, so its reels cut on the beat too.
  analyseMusic()
    .then((r) => (r.changed ? refreshBundle() : null))
    .catch((e) => console.warn("Beat analysis skipped:", e.message))
    .finally(() => warmUp());
  // Finish any send that was cut off when the app closed, then check how sent posts are doing.
  for (const p of getDb().posts) if (p.posting?.syncing) queueSync(p);
  setTimeout(() => refreshPosting().catch(() => {}), 10_000);
  setTimeout(maybeTidy, 60_000);
});
