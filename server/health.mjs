import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { DATA, MEDIA, ROOT } from "./paths.mjs";
import { findClaude } from "./claude.mjs";

/*
 * Looking after itself:
 * - health(): plain-English problems with a one-line fix, shown as a banner in the app.
 * - backup(): a daily copy of everything Anna has taught the studio (data/*.json and her logo) in
 *   data/backups/YYYY-MM-DD, keeping the last 14 days. Her photos and finished videos aren't copied (too big).
 * - cleanUp(): finished files of posts she skipped more than 30 days ago are removed to save space
 *   (the posts themselves stay in the list).
 */

const BACKUPS = path.join(DATA, "backups");

export const backup = () => {
  const day = new Date().toISOString().slice(0, 10);
  const dir = path.join(BACKUPS, day);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(DATA)) {
    const p = path.join(DATA, f);
    if ((f.endsWith(".json") || f.startsWith("logo-")) && fs.statSync(p).isFile()) fs.copyFileSync(p, path.join(dir, f));
  }
  const days = fs.readdirSync(BACKUPS).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 14))) fs.rmSync(path.join(BACKUPS, old), { recursive: true, force: true });
  return { dir: day, kept: Math.min(days.length, 14) };
};

export const cleanUp = (db, removeMedia) => {
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  let n = 0;
  for (const p of db.posts)
    if (p.status === "rejected" && p.media && new Date(p.createdAt).getTime() < cutoff) {
      removeMedia(p.media);
      p.media = null;
      n++;
    }
  return n;
};

const freeGB = () => {
  try {
    const s = fs.statfsSync(ROOT);
    return (s.bavail * s.bsize) / 1024 ** 3;
  } catch {
    return null;
  }
};
const folderGB = (dir) => {
  let total = 0;
  try {
    for (const f of fs.readdirSync(dir)) total += fs.statSync(path.join(dir, f)).size;
  } catch {}
  return total / 1024 ** 3;
};

/** Things that would stop the studio working, each with what to do about it. (Checked at most once a minute.) */
let cached = { at: 0, key: "", list: [] };
export const health = ({ posting }) => {
  const key = JSON.stringify([posting.mode, posting.hasKey, posting.accounts]);
  if (Date.now() - cached.at < 60_000 && cached.key === key) return cached.list;
  cached = { at: Date.now(), key, list: checkHealth({ posting }) };
  return cached.list;
};
const checkHealth = ({ posting }) => {
  const out = [];
  if (!findClaude())
    out.push({ level: "error", text: "Claude isn't installed on this computer, so I can't write posts.", fix: "Install the Claude desktop app, sign in, then restart Sparked Studio." });
  const free = freeGB();
  if (free !== null && free < 3)
    out.push({ level: free < 1 ? "error" : "warn", text: `This computer is nearly out of space (${free.toFixed(1)} GB left). Reels need room to be made.`, fix: "Delete some files you don't need, or empty the Recycle Bin." });
  if (posting.mode !== "test" && !posting.hasKey) out.push({ level: "warn", text: "Auto-posting is on, but Zernio isn't connected.", fix: "Open Settings and add your Zernio key." });
  if (posting.mode === "live" && posting.hasKey && !Object.values(posting.accounts || {}).some(Boolean))
    out.push({ level: "warn", text: "Zernio is connected, but no social accounts are linked to it.", fix: "Connect your accounts in Zernio, then press Check connection in Settings." });
  if (spawnSync("git", ["--version"], { windowsHide: true }).status !== 0)
    out.push({ level: "warn", text: "Help & changes can't work: git isn't installed.", fix: "Install Git for Windows (git-scm.com), then restart Sparked Studio." });
  if (folderGB(MEDIA) > 15) out.push({ level: "info", text: `Your finished posts take ${folderGB(MEDIA).toFixed(0)} GB.`, fix: "Delete old posts you no longer need from Approved or Review." });
  return out;
};
