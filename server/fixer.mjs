import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { DATA, ROOT } from "./paths.mjs";
import { extractJson, findClaude } from "./claude.mjs";

/*
 * "Help & changes": Anna says what's broken or what she'd like changed, and the Claude signed in on
 * this computer changes the studio itself. Every change is made safely:
 *   1. snapshot  – the code is saved in git first
 *   2. working   – Claude Code edits the studio's own files (nothing else; never her data)
 *   3. testing   – the self-test checks the code, starts a copy of the app and renders sample designs
 *   4. kept      – if everything passes, the change is saved and the app restarts with it
 *      undone    – if anything fails, the code is put back exactly as it was
 * The latest change can be undone from the page. History lives in data/changes.json.
 */

const FILE = path.join(DATA, "changes.json");
let changes = (() => {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    return [];
  }
})();
// A change cut off when the app closed is marked, and its half-made edits are put back.
// (Never in the self-test copy: it runs WHILE a change is being tested, and must not touch the code.)
if (process.env.STUDIO_SELFTEST !== "1")
for (const c of changes)
  if (["snapshot", "working", "testing"].includes(c.status)) {
    if (c.before) git(["reset", "--hard", c.before]), git(["clean", "-fd"]);
    c.status = "failed";
    c.summary = "The studio was closed while this was being worked on, so nothing was changed. Please ask again.";
  }
const save = () => {
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(changes.slice(-100), null, 2));
  fs.renameSync(`${FILE}.tmp`, FILE);
};
save();

export const getChanges = () => changes;

/* ---------------- git ---------------- */

function git(args) {
  const r = spawnSync("git", ["-c", "user.name=Sparked Studio", "-c", "user.email=studio@sparked.local", ...args], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${(r.stderr || r.stdout || "").trim().slice(0, 300)}`);
  return r.stdout.trim();
}
export const gitReady = () => {
  try {
    git(["rev-parse", "--is-inside-work-tree"]);
    return true;
  } catch {
    return false;
  }
};
const head = () => git(["rev-parse", "HEAD"]);
const dirty = () => git(["status", "--porcelain"]).length > 0;
const putBack = (before) => {
  git(["reset", "--hard", before]);
  git(["clean", "-fd"]); // removes new files Claude made; ignored folders (her data, uploads) are never touched
};

/* ---------------- Claude, as a coder ---------------- */

const runAgent = (prompt, { timeoutMs = 20 * 60 * 1000 } = {}) =>
  new Promise((resolve, reject) => {
    const exe = findClaude();
    if (!exe) return reject(new Error("Claude isn't installed or signed in on this computer."));
    const args = [
      "-p",
      "--output-format", "json",
      // it may read and edit files in the studio folder, and run the studio's own checks; nothing else
      "--permission-mode", "acceptEdits",
      "--allowedTools", "Read,Edit,Write,Glob,Grep,Bash(npm run check:quick),Bash(node --check:*)",
      "--disallowedTools", "WebFetch,WebSearch,Bash(git:*),Bash(rm:*),Bash(del:*),Bash(curl:*)",
    ];
    if (process.env.CLAUDE_MODEL) args.push("--model", process.env.CLAUDE_MODEL);
    const child = spawn(exe, args, { cwd: ROOT, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let out = "", err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("This took too long (over 20 minutes), so it was stopped."));
    }, timeoutMs);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => (clearTimeout(timer), reject(e)));
    child.on("close", () => {
      clearTimeout(timer);
      try {
        const env = JSON.parse(out);
        if (env.is_error) return reject(new Error(`Claude: ${String(env.result || env.subtype).slice(0, 300)}`));
        resolve(String(env.result || ""));
      } catch {
        reject(new Error(`Claude couldn't run. ${(err || out).slice(0, 300)}`));
      }
    });
    child.stdin.end(prompt);
  });

const PROMPT = (request) => `You are looking after Sparked Studio, the content app in this folder. It runs on the computer of Anna Lewandowska (a London matchmaker, not a programmer) and makes her Instagram, Facebook, LinkedIn and TikTok posts. README.md explains how it works.

Anna has asked (her words, maybe spoken aloud):
"""${request}"""

Do what she asked with the smallest sensible change.
- Only edit files in this folder: app/ (the screens), server/ (the logic), remotion/ (the designs), library/ (lists of templates, photos, stats). Never edit data/ (her posts and settings), node_modules/ or public/ media files.
- Keep everything calm, simple and on-brand. British English in anything she sees.
- Don't add npm packages, don't change how Claude or Zernio are connected, and don't remove features unless she clearly asked.
- If the problem isn't caused by the app (her internet, Instagram, her Claude login, Zernio), or would need a large new feature, change nothing and explain kindly what to do instead.
- When you've finished, run: npm run check:quick and fix anything it reports.

Finally reply with JSON only:
{"changed": true or false, "summary": "1-3 short sentences for Anna in plain English: what you changed and where she'll see it, or why you changed nothing"}`;

/* ---------------- the self-test ---------------- */

const selftest = () =>
  new Promise((resolve) => {
    const json = path.join(os.tmpdir(), `sparked-check-${crypto.randomBytes(4).toString("hex")}.json`);
    const child = spawn(process.execPath, [path.join(ROOT, "scripts", "selftest.mjs")], { cwd: ROOT, env: { ...process.env, SELFTEST_JSON: json }, windowsHide: true });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => {
      let r = { passed: code === 0, results: [] };
      try {
        r = JSON.parse(fs.readFileSync(json, "utf8"));
        fs.rmSync(json, { force: true });
      } catch {}
      resolve({ ...r, passed: code === 0 && r.passed !== false, log: out.slice(-2000) });
    });
  });

/* ---------------- what the app calls ---------------- */

/**
 * Make one change. `queue` runs it when nothing else is being made; `restart` restarts the app.
 * Returns the change record straight away; it updates as it goes.
 */
export const requestChange = (request, { queue, restart }) => {
  const text = String(request || "").trim().slice(0, 3000);
  if (!text) throw new Error("Tell me what's wrong or what you'd like changed.");
  if (!gitReady()) throw new Error("Changes aren't set up on this computer yet (the studio needs git).");
  if (changes.some((c) => ["queued", "snapshot", "working", "testing"].includes(c.status))) throw new Error("I'm still working on your last request. One at a time, please.");
  const c = { id: crypto.randomBytes(5).toString("hex"), at: new Date().toISOString(), request: text, status: "queued", summary: "" };
  changes.push(c);
  save();
  queue(async () => {
    const set = (status, extra = {}) => (Object.assign(c, { status, ...extra }), save());
    try {
      set("snapshot");
      if (dirty()) git(["add", "-A"]), git(["commit", "-q", "-m", `Snapshot before: ${text.slice(0, 60)}`]);
      c.before = head();
      set("working");
      const reply = await runAgent(PROMPT(text));
      let said = { changed: true, summary: "" };
      try {
        said = extractJson(reply);
      } catch {
        said.summary = reply.slice(-400);
      }
      const summary = String(said.summary || "").slice(0, 600);
      if (!dirty()) return set("no-change", { summary: summary || "Nothing needed changing.", finishedAt: new Date().toISOString() });
      set("testing", { summary });
      const t = await selftest();
      if (!t.passed) {
        putBack(c.before);
        return set("rolled-back", {
          summary: `I tried, but the studio didn't pass its checks afterwards, so I put everything back as it was. Nothing has changed.${summary ? ` (What I attempted: ${summary})` : ""}`,
          checks: (t.results || []).filter((r) => !r.ok).map((r) => r.name),
          finishedAt: new Date().toISOString(),
        });
      }
      git(["add", "-A"]);
      git(["commit", "-q", "-m", `Change: ${text.slice(0, 60)}\n\n${summary}`]);
      set("applied", { commit: head(), finishedAt: new Date().toISOString() });
      restart();
    } catch (e) {
      try {
        if (c.before) putBack(c.before);
      } catch {}
      set("failed", { summary: `That didn't work, so nothing was changed. ${e.message}`.slice(0, 600), finishedAt: new Date().toISOString() });
    }
  });
  return c;
};

/** Undo the most recent change that was kept. */
export const undoChange = (id, { restart }) => {
  const c = changes.find((x) => x.id === id);
  if (!c || c.status !== "applied") throw new Error("That change can't be undone.");
  const latest = [...changes].reverse().find((x) => x.status === "applied");
  if (latest?.id !== id) throw new Error("Undo the newer change first.");
  if (head() !== c.commit) throw new Error("Something else has changed since; this can't be undone automatically.");
  putBack(c.before);
  c.status = "undone";
  c.undoneAt = new Date().toISOString();
  save();
  restart();
  return c;
};
