import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { DATA } from "./paths.mjs";

/*
 * Talks to Claude through the official Claude Code program, signed in with the user's own Claude
 * subscription. This app never sees or stores the user's Claude login.
 */

const WORK_DIR = path.join(DATA, "claude-work");
fs.mkdirSync(WORK_DIR, { recursive: true });

const newestMatch = (base) => {
  // %LOCALAPPDATA%\Claude-Data\<id>\claude-code\<version>\<hash>\claude.exe (bundled with the Claude desktop app)
  const hits = [];
  try {
    for (const a of fs.readdirSync(base)) {
      const cc = path.join(base, a, "claude-code");
      if (!fs.existsSync(cc)) continue;
      for (const v of fs.readdirSync(cc)) {
        const vdir = path.join(cc, v);
        for (const h of fs.readdirSync(vdir)) {
          const exe = path.join(vdir, h, "claude.exe");
          if (fs.existsSync(exe)) hits.push({ exe, t: fs.statSync(exe).mtimeMs });
        }
      }
    }
  } catch {
    /* not there */
  }
  hits.sort((a, b) => b.t - a.t);
  return hits[0]?.exe || null;
};

let cached;
export const findClaude = () => {
  if (cached !== undefined) return cached;
  if (process.env.CLAUDE_PATH && fs.existsSync(process.env.CLAUDE_PATH)) return (cached = process.env.CLAUDE_PATH);
  try {
    const cmd = process.platform === "win32" ? "where" : "which";
    const out = execFileSync(cmd, ["claude"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const first = out.split(/\r?\n/).find(Boolean);
    if (first) return (cached = first.trim());
  } catch {
    /* not on PATH */
  }
  if (process.env.LOCALAPPDATA) {
    const bundled = newestMatch(path.join(process.env.LOCALAPPDATA, "Claude-Data"));
    if (bundled) return (cached = bundled);
  }
  return (cached = null);
};

/** Pull the first JSON object or array out of Claude's reply. */
export const extractJson = (text) => {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.search(/[{[]/);
  if (start < 0) throw new Error("Claude did not return JSON.");
  const open = body[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < body.length; i++) {
    const ch = body[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return JSON.parse(body.slice(start, i + 1));
  }
  throw new Error("Claude's reply was cut off.");
};

/**
 * Send one prompt, get parsed JSON back. If the reply isn't valid JSON (now and then a stray quote mark),
 * Claude is asked once to repair its own reply, instead of the whole batch failing.
 */
export const askClaude = async (prompt, opts = {}) => {
  const text = await runClaude(prompt, opts);
  try {
    return extractJson(text);
  } catch (e) {
    if (/cut off/.test(e.message) && text.length < 200) throw e;
    const fixed = await runClaude(
      `The text below was meant to be valid JSON but it doesn't parse (${e.message}). Return the same content as valid JSON: escape any quote marks inside strings, fix commas and brackets, and change nothing else. Reply with the JSON only.\n\n${text}`,
      { timeoutMs: opts.timeoutMs || 6 * 60 * 1000 },
    );
    return extractJson(fixed);
  }
};

const runClaude = (prompt, { timeoutMs = 6 * 60 * 1000, image = null } = {}) =>
  new Promise((resolve, reject) => {
    const exe = findClaude();
    if (!exe) return reject(new Error("Claude isn't installed on this computer. Install the Claude desktop app and sign in."));
    // With images, Claude gets only the Read tool, and only copies of those files in its work folder.
    const images = image ? (Array.isArray(image) ? image : [image]) : [];
    const copies = images.map((img) => {
      const c = path.join(WORK_DIR, path.basename(img));
      fs.copyFileSync(img, c);
      return c;
    });
    const args = ["-p", "--output-format", "json", "--tools", image ? "Read" : ""];
    if (image) args.push("--allowedTools", "Read");
    if (process.env.CLAUDE_MODEL) args.push("--model", process.env.CLAUDE_MODEL);
    const child = spawn(exe, args, { cwd: WORK_DIR, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Claude took too long to answer. Try again."));
    }, timeoutMs);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      for (const c of copies) fs.rmSync(c, { force: true });
      let envelope;
      try {
        envelope = JSON.parse(out);
      } catch {
        const hint = /log ?in|auth|sign in/i.test(out + err) ? " Open Claude and make sure you're signed in." : "";
        return reject(new Error(`Claude couldn't run (code ${code}).${hint} ${(err || out).slice(0, 300)}`.trim()));
      }
      if (envelope.is_error) return reject(new Error(`Claude: ${String(envelope.result || envelope.subtype || "error").slice(0, 300)}`));
      resolve(String(envelope.result || ""));
    });
    child.stdin.end(prompt);
  });
