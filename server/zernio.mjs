import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { DATA, MEDIA, ROOT } from "./paths.mjs";

/*
 * Posting through Zernio (zernio.com, formerly Late). Approved posts are handed to Zernio with their
 * calendar time as soon as they are approved, so they go out even when this computer is off.
 *
 * Modes:
 *   test  – nothing leaves this computer. Each "send" is written to data/zernio-test-log.json and the
 *           post is marked as scheduled, then as posted once its time passes. For trying the whole flow.
 *   draft – real Zernio, but posts are saved as drafts there (nothing is published). For the first real check.
 *   live  – real posting.
 *
 * Docs: https://docs.zernio.com  (POST /v1/media/presign, POST /v1/posts, GET /v1/posts/{id}, DELETE /v1/posts/{id})
 */

const BASE = "https://zernio.com/api/v1";
const FILE = path.join(DATA, "zernio.json");
const TEST_LOG = path.join(DATA, "zernio-test-log.json");
export const POST_PLATFORMS = ["instagram", "facebook", "linkedin", "tiktok"];

const read = () => {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return null;
  }
};
let cfg = { mode: "test", apiKey: "", accounts: {}, accountList: [], checkedAt: null, ...(read() || {}) };
const save = () => {
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
  fs.renameSync(tmp, FILE);
};

/** Settings for the app (never the key itself). */
export const publicConfig = () => ({
  mode: cfg.mode,
  hasKey: Boolean(cfg.apiKey),
  keyEnd: cfg.apiKey ? cfg.apiKey.slice(-4) : "",
  accounts: cfg.accounts,
  accountList: cfg.accountList,
  checkedAt: cfg.checkedAt,
  timezone: timezone(),
});

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London";

export const setConfig = ({ mode, apiKey, accounts }) => {
  // check everything first, so a refused change leaves the settings exactly as they were
  const k = typeof apiKey === "string" ? apiKey.trim() : null;
  if (k && !/^sk_[A-Za-z0-9]{20,}$/.test(k)) throw new Error("That doesn't look like a Zernio API key. It starts with sk_.");
  const nextKey = k === null ? cfg.apiKey : k;
  let nextMode = ["test", "draft", "live"].includes(mode) ? mode : cfg.mode;
  if (k === "") nextMode = "test";
  if (nextMode !== "test" && !nextKey) throw new Error("Add your Zernio API key first.");
  cfg.apiKey = nextKey;
  cfg.mode = nextMode;
  if (k !== null && k !== "") cfg.accountList = [];
  if (accounts && typeof accounts === "object")
    for (const p of POST_PLATFORMS) if (p in accounts) cfg.accounts[p] = accounts[p] ? String(accounts[p]) : null;
  save();
  return publicConfig();
};

/* ---------------- talking to Zernio ---------------- */

const api = async (method, p, body, headers = {}) => {
  const res = await fetch(BASE + p, {
    method,
    headers: { Authorization: `Bearer ${cfg.apiKey}`, ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text.slice(0, 200) };
  }
  if (!res.ok) {
    const msg = data.error?.message || data.message || data.error || `Zernio said ${res.status}`;
    const plain = res.status === 401 ? "Zernio didn't accept the API key. Check it in Settings." : res.status === 429 ? "Zernio is busy (too many requests). It will try again shortly." : String(msg);
    const err = new Error(plain);
    err.status = res.status;
    err.code = data.error?.code || data.code || null;
    throw err;
  }
  return data;
};

/** Check the key and fetch her connected accounts; the first account of each platform is picked unless she chose one. */
export const checkConnection = async () => {
  if (cfg.mode === "test" && !cfg.apiKey) {
    cfg.checkedAt = new Date().toISOString();
    save();
    return { ok: true, test: true, ...publicConfig() };
  }
  const data = await api("GET", "/accounts");
  const list = (data.accounts || [])
    .filter((a) => POST_PLATFORMS.includes(a.platform))
    .map((a) => ({ id: a._id, platform: a.platform, name: a.username || a.displayName || a.name || a._id, active: a.isActive !== false && a.status !== "disconnected" }));
  cfg.accountList = list;
  for (const p of POST_PLATFORMS) {
    const mine = list.filter((a) => a.platform === p);
    if (!mine.some((a) => a.id === cfg.accounts[p])) cfg.accounts[p] = mine[0]?.id || null;
  }
  cfg.checkedAt = new Date().toISOString();
  save();
  return { ok: true, ...publicConfig() };
};

/* ---------------- media ---------------- */

const ffprobePath = () => {
  const dir = path.join(ROOT, "node_modules", "@remotion");
  try {
    for (const d of fs.readdirSync(dir).filter((x) => x.startsWith("compositor-")))
      for (const name of ["ffprobe.exe", "ffprobe"]) if (fs.existsSync(path.join(dir, d, name))) return path.join(dir, d, name);
  } catch {}
  return "ffprobe";
};

const videoSeconds = (file) =>
  new Promise((resolve) =>
    execFile(ffprobePath(), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { windowsHide: true }, (e, out) => resolve(e ? null : Number(out) || null)),
  );

const upload = async (file) => {
  const ext = path.extname(file).toLowerCase();
  const contentType = ext === ".mp4" ? "video/mp4" : ext === ".png" ? "image/png" : "image/jpeg";
  const size = fs.statSync(file).size;
  const pre = await api("POST", "/media/presign", { filename: path.basename(file), contentType, size });
  const put = await fetch(pre.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: fs.readFileSync(file), signal: AbortSignal.timeout(300_000) });
  if (!put.ok) throw new Error(`Uploading the ${ext === ".mp4" ? "video" : "image"} to Zernio failed (${put.status}).`);
  return { url: pre.publicUrl, type: ext === ".mp4" ? "video" : "image" };
};

/* ---------------- building the post ---------------- */

const build = async (post, mediaList) => {
  const media = mediaList[0];
  const isVideo = media.type === "video";
  const seconds = isVideo ? await videoSeconds(path.join(MEDIA, post.media.file)) : null;
  const caption = (p) => String(post.captions?.[p] || post.captions?.instagram || "").trim();
  const missing = [];
  const platforms = [];
  for (const p of post.platforms || []) {
    const accountId = cfg.accounts[p] || (cfg.mode === "test" ? `test-${p}` : null);
    if (!accountId) {
      missing.push(p);
      continue;
    }
    const entry = { platform: p, accountId, customContent: caption(p) };
    // Facebook: short vertical videos go out as Reels (Meta allows 3-60 s); longer ones as feed videos.
    if (p === "facebook" && isVideo && seconds && seconds <= 60) entry.platformSpecificData = { contentType: "reel" };
    // Instagram: a single video is a Reel by default; keep it on the main grid too.
    // Licensed Instagram music she picked replaces the reel's own music there (other platforms keep the studio track).
    if (p === "instagram" && isVideo)
      entry.platformSpecificData = {
        shareToFeed: true,
        ...(post.igMusic?.id && !String(post.igMusic.id).startsWith("sample-")
          ? { audioConfiguration: { audioId: String(post.igMusic.id), audioVolume: 100, videoVolume: post.props?.music ? 0 : 100 } }
          : {}),
      };
    platforms.push(entry);
  }
  if (!platforms.length) throw new Error(missing.length ? `No ${missing.join(", ")} account is connected in Zernio yet.` : "Pick at least one platform.");
  const body = {
    content: caption(post.platforms[0]),
    platforms,
    mediaItems: mediaList.map((m) => ({ url: m.url, type: m.type })),
    scheduledFor: post.schedule.at, // her local time, read with the timezone below
    timezone: timezone(),
    ...(cfg.mode === "draft" ? { isDraft: true } : {}),
  };
  if (platforms.some((x) => x.platform === "tiktok")) {
    body.tiktokSettings = {
      privacy_level: "PUBLIC_TO_EVERYONE",
      allow_comment: true,
      allow_duet: false,
      allow_stitch: false,
      // Anna approves each post in the studio before it is sent, which is TikTok's required preview and consent.
      content_preview_confirmed: true,
      express_consent_given: true,
      ...(isVideo ? {} : { media_type: "photo", description: caption("tiktok").slice(0, 4000) }),
    };
  }
  return { body, missing };
};

/* ---------------- test mode ---------------- */

const testLog = (entry) => {
  let log = [];
  try {
    log = JSON.parse(fs.readFileSync(TEST_LOG, "utf8"));
  } catch {}
  log.push({ at: new Date().toISOString(), ...entry });
  fs.writeFileSync(TEST_LOG, JSON.stringify(log.slice(-200), null, 2));
};

/* ---------------- what the app calls ---------------- */

const FINAL = ["published", "failed", "cancelled"];
const platformStates = (zp = []) =>
  zp.map((x) => ({ platform: x.platform, state: x.status || "scheduled", url: x.platformPostUrl || null, error: x.errorMessage || x.error || null }));

/**
 * Send an approved, scheduled post to Zernio (replacing what was sent before), or take it back
 * if it is no longer approved or scheduled. Returns the post's new "posting" record.
 */
export const syncPost = async (post) => {
  const prev = post.posting;
  // Already out: keep the record (and its links) whatever happens to the post here, and never post it twice.
  if (prev?.state === "published") return { ...prev, syncing: false };
  const wanted = post.status === "approved" && post.schedule?.at && post.media?.file;
  if (prev?.id) await cancelRemote(prev);
  if (!wanted) return null;

  const mode = cfg.mode;
  // A time that has already passed would make Zernio publish straight away; only test mode may do that (to try it out).
  if (mode !== "test" && new Date(post.schedule.at) < new Date(Date.now() - 5 * 60 * 1000)) throw new Error("This posting time has passed. Pick a new time.");
  if (mode === "test") {
    const media = (post.media.files || [post.media.file]).map((f) => ({ url: `file://${f}`, type: f.endsWith(".mp4") ? "video" : "image" }));
    const { body, missing } = await build(post, media).catch((e) => ({ body: null, error: e }));
    const id = `test_${crypto.randomBytes(5).toString("hex")}`;
    testLog({ id, postId: post.id, request: body || { platforms: post.platforms } });
    return { mode, id, state: "scheduled", at: post.schedule.at, sentAt: new Date().toISOString(), platforms: (post.platforms || []).map((p) => ({ platform: p, state: "scheduled", url: null, error: null })), missing: missing || [], error: null };
  }

  const media = [];
  for (const f of post.media.files || [post.media.file]) media.push(await upload(path.join(MEDIA, f)));
  const { body, missing } = await build(post, media);
  const key = crypto.createHash("sha1").update(JSON.stringify(body)).digest("hex");
  const res = await api("POST", "/posts", body, { "Idempotency-Key": key });
  const zp = res.post || {};
  return {
    mode,
    id: zp._id,
    state: zp.status || (mode === "draft" ? "draft" : "scheduled"),
    at: post.schedule.at,
    sentAt: new Date().toISOString(),
    platforms: platformStates(zp.platforms).length ? platformStates(zp.platforms) : platforms(post),
    missing,
    warnings: res.warnings || [],
    error: null,
  };
};
const platforms = (post) => (post.platforms || []).map((p) => ({ platform: p, state: "scheduled", url: null, error: null }));

/** Take a post back from Zernio (only possible before it's published). */
export const cancelRemote = async (posting) => {
  if (!posting?.id || posting.state === "published") return;
  if (posting.mode === "test" || String(posting.id).startsWith("test_")) return testLog({ id: posting.id, cancelled: true });
  try {
    await api("DELETE", `/posts/${posting.id}`);
  } catch (e) {
    if (e.status !== 404) throw e;
  }
};

/** Ask Zernio how a post is doing. */
export const refreshPost = async (posting) => {
  if (!posting?.id || FINAL.includes(posting.state)) return posting;
  if (posting.mode === "test") {
    const due = new Date(posting.at) <= new Date();
    return due ? { ...posting, state: "published", platforms: posting.platforms.map((x) => ({ ...x, state: "published" })) } : posting;
  }
  const data = await api("GET", `/posts/${posting.id}`);
  const zp = data.post || {};
  const pl = platformStates(zp.platforms);
  const errors = pl.filter((x) => x.error).map((x) => `${x.platform}: ${x.error}`);
  return { ...posting, state: zp.status || posting.state, platforms: pl.length ? pl : posting.platforms, error: errors.join(" · ") || null, checkedAt: new Date().toISOString() };
};

export const isFinal = (posting) => FINAL.includes(posting?.state);
export const getMode = () => cfg.mode;

/* ---------------- Instagram licensed music ---------------- */

/** Real search needs a key and a connected Instagram; otherwise the studio shows sample tracks so the picker can be tried. */
export const igMusicReady = () => Boolean(cfg.apiKey && cfg.accounts.instagram);

const SAMPLES = [
  ["1081.mp3", "We'll Be Okay"],
  ["659.mp3", "Romantic"],
  ["601.mp3", "Skyline"],
  ["43.mp3", "True Love"],
  ["599.mp3", "Possible Dreams"],
  ["1028.mp3", "Fifth of February"],
];

/**
 * Search Instagram's licensed music, or the trending list when q is empty.
 * GET /v1/accounts/{accountId}/instagram/audio?audioType=music&q=
 *   -> { audio: [ { audioId, title, displayArtist, durationInMs, coverArtworkThumbnailUrl, downloadUrl, onPlatformAudioPreviewLink } ] }
 * Up to ~30 results, no paging (Meta's limit).
 */
export const searchIgMusic = async (q = "") => {
  if (!igMusicReady()) {
    const words = String(q).toLowerCase().split(/\s+/).filter(Boolean);
    const hits = SAMPLES.filter(([, t]) => words.some((w) => t.toLowerCase().includes(w)));
    const list = [...new Map([...hits, ...SAMPLES].map((x) => [x[0], x])).values()];
    return {
      sample: true,
      tracks: list.map(([file, title]) => ({ id: "sample-" + file, title, artist: "Sample track", durationMs: null, cover: null, preview: "/music/" + file, link: null })),
    };
  }
  try {
    const qs = new URLSearchParams({ audioType: "music", ...(q ? { q } : {}) });
    const data = await api("GET", "/accounts/" + cfg.accounts.instagram + "/instagram/audio?" + qs);
    const tracks = (data.audio || [])
      .filter((a) => a.audioId)
      .map((a) => ({
        id: String(a.audioId),
        title: a.title || "Untitled",
        artist: a.displayArtist || "",
        durationMs: a.durationInMs || null,
        cover: a.coverArtworkThumbnailUrl || null,
        preview: a.downloadUrl || null,
        link: a.onPlatformAudioPreviewLink || null,
      }));
    return { sample: false, tracks };
  } catch (e) {
    if (e.code === "instagram_audio_requires_facebook_login")
      throw new Error("Your Instagram is connected to Zernio with Instagram login. To use Instagram music, reconnect it in Zernio and choose \"Continue with Facebook\".");
    throw e;
  }
};
