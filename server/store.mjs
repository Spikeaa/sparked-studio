import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DATA, LIBRARY, MEDIA } from "./paths.mjs";

fs.mkdirSync(MEDIA, { recursive: true });

const DB_FILE = path.join(DATA, "db.json");
const TASTE_FILE = path.join(DATA, "taste.json");

export const DEFAULT_SLOTS = {
  instagram: [
    { day: 2, time: "19:00" },
    { day: 4, time: "19:00" },
    { day: 6, time: "10:00" },
    { day: 0, time: "18:00" },
  ],
  facebook: [
    { day: 2, time: "19:00" },
    { day: 4, time: "19:00" },
    { day: 6, time: "10:00" },
    { day: 0, time: "18:00" },
  ],
  linkedin: [
    { day: 2, time: "08:30" },
    { day: 3, time: "08:30" },
  ],
  tiktok: [
    { day: 3, time: "19:30" },
    { day: 5, time: "18:00" },
    { day: 0, time: "19:00" },
  ],
};

const readJson = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};

const writeJson = (file, value) => {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
};

export const library = {
  templates: readJson(path.join(LIBRARY, "templates.json"), []),
  photos: readJson(path.join(LIBRARY, "photos.json"), []),
  stats: readJson(path.join(LIBRARY, "stats.json"), []),
  videos: readJson(path.join(LIBRARY, "videos.json"), []),
  music: readJson(path.join(LIBRARY, "music.json"), []),
};

let db = readJson(DB_FILE, null) || { posts: [], batches: [], settings: { slots: DEFAULT_SLOTS } };
db.settings.customPillars ||= [];
db.settings.slots ||= structuredClone(DEFAULT_SLOTS);
if (!db.settings.slots.tiktok) db.settings.slots.tiktok = structuredClone(DEFAULT_SLOTS.tiktok);
/*
 * Voice of Anna: everything she has told the studio, as short notes.
 * kind: like | avoid | story | opinion | idea | rule
 */
const VOICE_FILE = path.join(DATA, "voice.json");
export const VOICE_KINDS = ["like", "avoid", "story", "opinion", "idea", "rule"];
let voice = readJson(VOICE_FILE, null);
if (!voice) {
  // First run, or upgrading from the old "taste" lists.
  const old = readJson(TASTE_FILE, null) || readJson(path.join(LIBRARY, "taste.default.json"), {});
  const at = new Date().toISOString();
  const mk = (kind, text, from = "") => ({ id: crypto.randomBytes(5).toString("hex"), kind, text, at, from });
  voice = {
    notes: [
      ...(old.likes || []).map((t) => mk("like", t, "Anna's first voice notes")),
      ...(old.dislikes || []).map((t) => mk("avoid", t, "Anna's first voice notes")),
      ...(old.notes || []).map((t) => mk("rule", t)),
      ...(old.learned || []).map((l) => mk("like", l.text, l.from)),
    ],
    log: [],
  };
  fs.writeFileSync(VOICE_FILE, JSON.stringify(voice, null, 2));
}
const saveVoice = () => writeJson(VOICE_FILE, voice);
export const getVoice = () => voice;
export const addNote = (kind, text, from = "") => {
  const t = String(text || "").trim().slice(0, 400);
  if (!t || !VOICE_KINDS.includes(kind)) return null;
  if (voice.notes.some((n) => n.text.toLowerCase() === t.toLowerCase())) return null;
  const note = { id: crypto.randomBytes(5).toString("hex"), kind, text: t, at: new Date().toISOString(), from: String(from).slice(0, 300) };
  voice.notes.push(note);
  saveVoice();
  return note;
};
export const removeNote = (id) => {
  voice.notes = voice.notes.filter((n) => n.id !== id);
  saveVoice();
};
export const logTalk = (entry) => {
  voice.log.push({ id: crypto.randomBytes(5).toString("hex"), at: new Date().toISOString(), ...entry });
  voice.log = voice.log.slice(-100);
  saveVoice();
};
// Old name kept for the lesson code paths.
export const addLesson = (text, from) => addNote("like", text, from);

// Anything left mid-render when the app was closed gets marked so it can be retried.
for (const p of db.posts) {
  if (["queued", "rendering", "changing"].includes(p.status)) {
    p.status = "failed";
    p.error = "The studio was closed before this finished. Press Retry.";
  }
}
for (const b of db.batches) if (b.status === "working") b.status = "failed";

export const save = () => writeJson(DB_FILE, db);
export const getDb = () => db;

export const newId = () => crypto.randomBytes(5).toString("hex");
export const findPost = (id) => db.posts.find((p) => p.id === id);

/* Tidy-up: merge notes that say the same thing, keep the newest when they disagree. The old set is kept for undo. */
export const applyTidy = (newNotes, summary) => {
  voice.tidy = { at: new Date().toISOString(), before: voice.notes, summary: String(summary || "").slice(0, 400), count: { before: voice.notes.length, after: newNotes.length } };
  voice.notes = newNotes;
  saveVoice();
  return voice.tidy;
};
export const undoTidy = () => {
  if (!voice.tidy?.before) return false;
  voice.notes = voice.tidy.before;
  voice.tidy = { at: voice.tidy.at, undone: true, count: voice.tidy.count };
  saveVoice();
  return true;
};
