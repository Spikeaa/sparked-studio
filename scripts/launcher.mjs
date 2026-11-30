/*
 * Keeps Sparked Studio running in the background.
 * - Starts the server, and restarts it when it asks to (exit code 75, after a change was applied or undone).
 * - If it crashes, starts it again after a short wait; after 5 crashes in 2 minutes it stops trying
 *   and writes the reason to data/launcher.json, which the desktop icon shows.
 * - Only one copy runs: a second launcher exits straight away.
 * Output goes to data/logs/studio.log (kept under ~5 MB).
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");
const LOGS = path.join(DATA, "logs");
const LOCK = path.join(DATA, "launcher.lock");
const STATUS = path.join(DATA, "launcher.json");
fs.mkdirSync(LOGS, { recursive: true });

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
try {
  const other = Number(fs.readFileSync(LOCK, "utf8"));
  if (other && other !== process.pid && alive(other)) process.exit(0);
} catch {}
fs.writeFileSync(LOCK, String(process.pid));

const logFile = path.join(LOGS, "studio.log");
const log = (line) => {
  try {
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > 5 * 1024 * 1024) fs.renameSync(logFile, `${logFile}.old`);
    fs.appendFileSync(logFile, `${new Date().toISOString()} ${line}\n`);
  } catch {}
};
const status = (s) => fs.writeFileSync(STATUS, JSON.stringify({ ...s, at: new Date().toISOString() }, null, 2));

let crashes = [];
const start = () => {
  log("starting studio");
  status({ state: "running", pid: process.pid });
  const child = spawn(process.execPath, [path.join(ROOT, "server", "server.mjs")], {
    cwd: ROOT,
    env: { ...process.env, OPEN: "0", STUDIO_SUPERVISED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout.on("data", (d) => log(String(d).trimEnd()));
  child.stderr.on("data", (d) => log("ERR " + String(d).trimEnd()));
  child.on("exit", (code) => {
    if (code === 75) {
      log("restart requested");
      return setTimeout(start, 500);
    }
    log(`studio stopped (code ${code})`);
    const now = Date.now();
    crashes = crashes.filter((t) => now - t < 2 * 60 * 1000).concat(now);
    if (crashes.length >= 5) {
      status({ state: "crashed", reason: "The studio stopped 5 times in 2 minutes. See data/logs/studio.log." });
      fs.rmSync(LOCK, { force: true });
      process.exit(1);
    }
    setTimeout(start, [2000, 5000, 15000][Math.min(crashes.length - 1, 2)]);
  });
};
process.on("exit", () => fs.rmSync(LOCK, { force: true }));
start();
