/*
 * Self-test: does the studio still work? Used after every change her Claude makes (and by `npm run check`).
 *   1. The code: TypeScript for the designs, syntax for the server and the app.
 *   2. The app: starts a second copy on a spare port, with a COPY of the data, and asks it for its state and page.
 *   3. The designs: renders a sample image, a frame of each reel design and a carousel slide.
 * Prints one line per check and exits 0 only if everything passed.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
const ok = (name, detail = "") => results.push({ name, ok: true, detail }) && console.log(`✓ ${name}${detail ? ` (${detail})` : ""}`);
const bad = (name, detail = "") => results.push({ name, ok: false, detail: String(detail).slice(0, 600) }) && console.log(`✗ ${name}: ${String(detail).slice(0, 600)}`);

// For testing the "put it back" path: if this file exists, the self-test always fails.
if (fs.existsSync(path.join(ROOT, "data", "force-selftest-fail"))) bad("Forced failure", "data/force-selftest-fail exists (used to test that failed changes are put back)");

// 1. code
{
  const tsc = spawnSync(process.execPath, [path.join(ROOT, "node_modules", "typescript", "bin", "tsc"), "--noEmit", "-p", ROOT], { encoding: "utf8" });
  tsc.status === 0 ? ok("Designs compile") : bad("Designs compile", tsc.stdout || tsc.stderr);
  const files = [...fs.readdirSync(path.join(ROOT, "server")).filter((f) => f.endsWith(".mjs")).map((f) => path.join(ROOT, "server", f)), path.join(ROOT, "app", "app.js")];
  const broken = files.filter((f) => spawnSync(process.execPath, ["--check", f]).status !== 0);
  broken.length ? bad("Server and app code", broken.map((f) => path.relative(ROOT, f)).join(", ")) : ok("Server and app code", `${files.length} files`);
}

// 2. app (a second copy, its own port and a copy of the data, so the real app and her posts are never touched)
if (results.every((r) => r.ok)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sparked-selftest-"));
  const src = path.join(ROOT, "data");
  if (fs.existsSync(src)) for (const f of fs.readdirSync(src)) if (f.endsWith(".json")) fs.copyFileSync(path.join(src, f), path.join(tmp, f));
  fs.mkdirSync(path.join(tmp, "media"), { recursive: true });
  const port = 3290 + Math.floor(Math.random() * 9);
  const child = spawn(process.execPath, [path.join(ROOT, "server", "server.mjs")], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), OPEN: "0", STUDIO_DATA: tmp, STUDIO_SELFTEST: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  try {
    let state = null;
    for (let i = 0; i < 40 && !state; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api/state`);
        if (r.ok) state = await r.json();
      } catch {}
    }
    if (!state || !Array.isArray(state.posts)) bad("App starts", log.slice(-600) || "no answer");
    else {
      ok("App starts", `${state.posts.length} posts loaded`);
      const page = await fetch(`http://127.0.0.1:${port}/`).then((r) => r.text());
      page.includes("app.js") ? ok("App page loads") : bad("App page loads", page.slice(0, 200));
    }
  } finally {
    child.kill();
    setTimeout(() => fs.rmSync(tmp, { recursive: true, force: true }), 1500);
  }
}

// 3. designs
if (results.every((r) => r.ok) && !process.argv.includes("--quick")) {
  try {
    const { bundle } = await import("@remotion/bundler");
    const { renderStill, selectComposition } = await import("@remotion/renderer");
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "sparked-render-"));
    const serveUrl = await bundle({ entryPoint: path.join(ROOT, "remotion", "index.ts"), publicDir: path.join(ROOT, "public") });
    const photo = JSON.parse(fs.readFileSync(path.join(ROOT, "library", "photos.json"), "utf8"))[0].file;
    const scenes = [
      { type: "quote", text: "Ease is a better sign", accent: "than fireworks" },
      { type: "list", title: "Before a second date", items: ["Did I feel at ease?", "Was I curious?"] },
      { type: "outro" },
    ];
    const jobs = [
      ["Image design", "quote-photo", { kicker: "A reminder", lead: "Real love won't ask you", accent: "to be smaller", photo }, 0],
      ["Carousel slide", "carousel", { kicker: "Test", title: "Three things", items: [{ title: "One", body: "First." }, { title: "Two", body: "Second." }], cta: "Save this", page: 1 }, 0],
      ...["bold", "notes", "editorial", "cinematic"].map((d) => [`Reel: ${d}`, "story-reel", { design: d, music: "", sfx: false, scenes }, 90]),
      ["Reel: free layout", "story-reel", { design: "free", music: "", sfx: false, scenes: [{ type: "layout", bg: { kind: "color", color: "cream" }, elements: [{ kind: "text", text: "A test of free layouts", font: "serif", size: "xl", box: { x: 0, y: 20, w: 100 }, highlight: "free" }, { kind: "button", text: "Save this", box: { x: 0, y: 70, w: 60 } }] }, { type: "outro" }] }, 60],
    ];
    for (const [name, id, props, frame] of jobs) {
      try {
        const composition = await selectComposition({ serveUrl, id, inputProps: props });
        const file = path.join(out, `${id}-${name.replace(/\W+/g, "-")}.jpg`);
        await renderStill({ composition: { ...composition, props }, serveUrl, inputProps: props, chromiumOptions: { gl: "angle" }, frame, output: file, imageFormat: "jpeg", scale: 0.25 });
        fs.statSync(file).size > 2000 ? ok(name) : bad(name, "empty picture");
      } catch (e) {
        bad(name, e.message);
      }
    }
    fs.rmSync(out, { recursive: true, force: true });
  } catch (e) {
    bad("Rendering", e.message);
  }
}

const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `\nSELFTEST FAILED: ${failed.length} of ${results.length} checks` : `\nSELFTEST PASSED: ${results.length} checks`);
if (process.env.SELFTEST_JSON) fs.writeFileSync(process.env.SELFTEST_JSON, JSON.stringify({ passed: !failed.length, results }, null, 2));
process.exit(failed.length ? 1 : 0);
