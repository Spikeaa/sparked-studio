import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { DATA, PUBLIC, ROOT } from "./paths.mjs";
import { library } from "./store.mjs";
import { askClaude } from "./claude.mjs";

/*
 * Anna's own photos and videos ("My media").
 * Files live next to the stock library (public/photos/mine-*.jpg, public/videos/mine-*.mp4, not in git)
 * so every design can use them unchanged. Claude looks at each one and writes a short description, which is
 * how it knows when to use it. The list itself is data/mine.json.
 */

const FILE = path.join(DATA, "mine.json");
const PHOTOS = path.join(PUBLIC, "photos");
const VIDEOS = path.join(PUBLIC, "videos");
export const TMP = path.join(DATA, "uploads");
fs.mkdirSync(TMP, { recursive: true });

let mine = (() => {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return [];
  }
})();
const save = () => {
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(mine, null, 2));
  fs.renameSync(`${FILE}.tmp`, FILE);
};
let onChange = () => {};
/** Called when the set of usable files changes (the renderer re-reads its files). */
export const whenLibraryChanges = (fn) => (onChange = fn);

export const getMine = () => mine;

/* ---------------- in the library Claude and the editor use ---------------- */

const libEntry = (m) =>
  m.kind === "photo"
    ? { file: m.file, shape: m.shape || "portrait", describes: m.describes || "Anna's own photo.", mine: true, faces: Boolean(m.faces) }
    : { file: m.file, describes: m.describes || "Anna's own footage.", mine: true, faces: Boolean(m.faces), poster: m.poster };

const syncLibrary = () => {
  for (const kind of ["photos", "videos"]) {
    const keep = library[kind].filter((x) => !x.mine);
    const add = mine.filter((m) => m.status === "ready" && (kind === "photos" ? m.kind === "photo" : m.kind === "video")).map(libEntry);
    library[kind].splice(0, library[kind].length, ...add, ...keep); // hers first
  }
};
for (const m of mine) if (m.status !== "ready") m.status = "failed"; // cut off when the app closed
syncLibrary();

/* ---------------- helpers ---------------- */

const tool = (name) => {
  const dir = path.join(ROOT, "node_modules", "@remotion");
  try {
    for (const d of fs.readdirSync(dir).filter((x) => x.startsWith("compositor-")))
      for (const n of [`${name}.exe`, name]) if (fs.existsSync(path.join(dir, d, n))) return path.join(dir, d, n);
  } catch {}
  return name;
};
const run = (exe, args) =>
  new Promise((resolve, reject) => execFile(tool(exe), args, { windowsHide: true, maxBuffer: 1 << 20 }, (e, out, err) => (e ? reject(new Error(String(err || e.message).slice(-300))) : resolve(String(out)))));

const shapeOf = (w, h) => (!w || !h ? "portrait" : Math.abs(w - h) / Math.max(w, h) < 0.08 ? "square" : w > h ? "landscape" : "portrait");

/** Claude looks at the picture and says what it shows, its mood, and whether faces are visible. */
const describe = async (m, image) => {
  const r = await askClaude(
    `This is ${m.kind === "photo" ? "a photo" : "a still from a short video"} that Anna Lewandowska (a London matchmaker, brand: Sparked Connection) added to her content studio, to use in her Instagram, Facebook, LinkedIn and TikTok posts.
Look at the image file "${path.basename(image)}" in the current folder with the Read tool.
Describe it in one sentence of at most 30 words for the studio: what it shows, the setting and the mood. Then say what kind of post it suits (e.g. quotes, events, advice, self-love, behind the scenes).
Also say whether any person's face is clearly recognisable (important: posts must not show clients without their permission).
Reply with JSON only: {"describes":"...","faces":true|false}`,
    { timeoutMs: 3 * 60 * 1000, image },
  );
  m.describes = String(r.describes || "").trim().slice(0, 300) || `Anna's own ${m.kind}.`;
  m.faces = Boolean(r.faces);
};

/* ---------------- adding ---------------- */

/** A photo, already turned upright and resized to JPEG in her browser. */
export const addPhoto = async (tmpFile, { width, height, name }) => {
  const id = crypto.randomBytes(5).toString("hex");
  const file = `mine-${id}.jpg`;
  fs.renameSync(tmpFile, path.join(PHOTOS, file));
  const m = { id, kind: "photo", file, name: String(name || "").slice(0, 120), shape: shapeOf(width, height), describes: "", faces: false, status: "describing", addedAt: new Date().toISOString() };
  mine.unshift(m);
  save();
  (async () => {
    try {
      await describe(m, path.join(PHOTOS, file));
    } catch (e) {
      m.describes = "Anna's own photo.";
      m.note = "Couldn't describe it automatically. Add a few words yourself.";
    }
    m.status = "ready";
    save();
    syncLibrary();
    onChange();
  })();
  return m;
};

/** A video from her phone: upright, up to 15 s from the start, sound removed (it's background footage), H.264. */
export const addVideo = async (tmpFile, { name }) => {
  const id = crypto.randomBytes(5).toString("hex");
  const file = `mine-${id}.mp4`;
  const poster = `mine-${id}.jpg`;
  const m = { id, kind: "video", file, poster, name: String(name || "").slice(0, 120), describes: "", faces: false, status: "processing", addedAt: new Date().toISOString() };
  mine.unshift(m);
  save();
  (async () => {
    try {
      // shorter side 1080 px, whichever way round the video is
      await run("ffmpeg", [
        "-y", "-i", tmpFile, "-t", "15", "-an",
        "-vf", "scale='if(gt(iw,ih),-2,1080)':'if(gt(iw,ih),1080,-2)'",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        path.join(VIDEOS, file),
      ]);
      await run("ffmpeg", ["-y", "-ss", "1", "-i", path.join(VIDEOS, file), "-frames:v", "1", "-vf", "scale=540:-2", "-q:v", "4", path.join(VIDEOS, poster)]);
      const dims = (await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", path.join(VIDEOS, file)]).catch(() => "{}"));
      const j = JSON.parse(dims || "{}");
      m.shape = shapeOf(j.streams?.[0]?.width, j.streams?.[0]?.height);
      m.seconds = Math.round(Number(j.format?.duration) || 0);
      m.status = "describing";
      save();
      try {
        await describe(m, path.join(VIDEOS, poster));
      } catch {
        m.describes = "Anna's own footage.";
        m.note = "Couldn't describe it automatically. Add a few words yourself.";
      }
      m.status = "ready";
    } catch (e) {
      m.status = "failed";
      m.note = "Couldn't read this video. Try an MP4 or MOV from your phone.";
      console.warn("Video failed:", e.message);
    } finally {
      fs.rmSync(tmpFile, { force: true });
    }
    save();
    syncLibrary();
    onChange();
  })();
  return m;
};

/* ---------------- changing ---------------- */

export const setDescription = (id, text) => {
  const m = mine.find((x) => x.id === id);
  if (!m) return null;
  m.describes = String(text || "").trim().slice(0, 300) || m.describes;
  delete m.note;
  save();
  syncLibrary();
  return m;
};

export const removeMine = (id) => {
  const m = mine.find((x) => x.id === id);
  if (!m) return false;
  const dir = m.kind === "photo" ? PHOTOS : VIDEOS;
  for (const f of [m.file, m.poster]) if (f) fs.rmSync(path.join(dir, f), { force: true });
  mine = mine.filter((x) => x.id !== id);
  save();
  syncLibrary();
  onChange();
  return true;
};
