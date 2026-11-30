import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { PUBLIC, ROOT } from "./paths.mjs";

/*
 * Finds the beat in each music track, so reel scene changes can land on it.
 * Decodes the track to mono PCM with the ffmpeg that comes with Remotion, builds an onset curve
 * (spectral flux), finds the tempo by autocorrelation (60-150 BPM), then the beat phase.
 * Results go to remotion/music-beats.json: { "<file>": { bpm, offset, period, confidence } } (seconds).
 * Tracks already analysed are skipped; new tracks are analysed when the app starts.
 */

const OUT = path.join(ROOT, "remotion", "music-beats.json");
const SR = 11025;
const HOP = 256; // ~23 ms
const N = 1024;

const ffmpeg = () => {
  const dir = path.join(ROOT, "node_modules", "@remotion");
  for (const d of fs.readdirSync(dir).filter((x) => x.startsWith("compositor-")))
    for (const n of ["ffmpeg.exe", "ffmpeg"]) if (fs.existsSync(path.join(dir, d, n))) return path.join(dir, d, n);
  return "ffmpeg";
};

const decode = (file) =>
  new Promise((resolve, reject) =>
    execFile(ffmpeg(), ["-v", "error", "-i", file, "-t", "90", "-ac", "1", "-ar", String(SR), "-c:a", "pcm_s16le", "-f", "wav", "-"], { encoding: "buffer", maxBuffer: 64 << 20, windowsHide: true }, (e, out) => {
      if (e) return reject(e);
      const data = out.indexOf("data");
      const pcm = out.subarray(data + 8);
      const s = new Float32Array(pcm.length >> 1);
      for (let i = 0; i < s.length; i++) s[i] = pcm.readInt16LE(i * 2) / 32768;
      resolve(s);
    }),
  );

/** In-place radix-2 FFT. */
const fft = (re, im) => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k);
        const xr = re[i + k + len / 2] * c - im[i + k + len / 2] * s;
        const xi = re[i + k + len / 2] * s + im[i + k + len / 2] * c;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
  }
};

/** Onset strength per hop: positive change in log magnitude across the spectrum. */
const onsets = (s) => {
  const frames = Math.floor((s.length - N) / HOP);
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  let prev = new Float32Array(N / 2);
  const env = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let i = 0; i < N; i++) re[i] = s[f * HOP + i] * win[i];
    fft(re, im);
    const mag = new Float32Array(N / 2);
    let flux = 0;
    for (let b = 1; b < N / 2; b++) {
      mag[b] = Math.log1p(100 * Math.hypot(re[b], im[b]));
      const d = mag[b] - prev[b];
      if (d > 0) flux += d;
    }
    env[f] = flux;
    prev = mag;
  }
  // remove the slow trend so only the hits remain
  const out = new Float32Array(frames);
  const w = 16;
  for (let i = 0; i < frames; i++) {
    let m = 0, c = 0;
    for (let j = Math.max(0, i - w); j < Math.min(frames, i + w); j++) (m += env[j]), c++;
    out[i] = Math.max(0, env[i] - m / c);
  }
  return out;
};

const analyse = (env) => {
  const fps = SR / HOP; // onset frames per second
  const minLag = Math.round((60 / 150) * fps), maxLag = Math.round((60 / 60) * fps);
  let best = 0, bestLag = 0, total = 0;
  const scores = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = lag; i < env.length; i++) sum += env[i] * env[i - lag];
    // gently prefer tempos near 90 BPM, where calm music usually sits
    const bpm = (60 * fps) / lag;
    const w = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 90) / 0.9, 2));
    scores.push(sum * w);
    total += sum * w;
    if (sum * w > best) (best = sum * w), (bestLag = lag);
  }
  // Refine period and phase together, to a fraction of a hop: a beat grid that lines up with the most hits.
  // (An integer lag is up to ~1.5% off, which drifts by half a second over a reel.)
  const hit = (t) => {
    const i = Math.round(t);
    return Math.max(env[i - 1] || 0, env[i] || 0, env[i + 1] || 0);
  };
  let bestP = bestLag, bestOff = 0, bestScore = -1;
  for (let p = bestLag - 1; p <= bestLag + 1; p += 0.02) {
    for (let o = 0; o < p; o += 0.5) {
      let sum = 0;
      for (let t = o; t < env.length; t += p) sum += hit(t);
      if (sum > bestScore) (bestScore = sum), (bestP = p), (bestOff = o);
    }
  }
  const period = bestP / fps;
  const mean = total / scores.length;
  return { bpm: Math.round((60 / period) * 10) / 10, period, offset: bestOff / fps, confidence: Math.round((best / mean) * 100) / 100 };
};

/**
 * Soft piano music often has notes between the beats, so the grid can lock onto the off-beat.
 * Check with plain loudness jumps: if they're stronger halfway between our beats, move the grid by half a beat.
 * "clarity" is how much stronger the beat is than the in-between (1 = no difference).
 */
const settlePhase = (s, g) => {
  const hop = Math.round(SR / 100); // 10 ms
  const e = [];
  for (let i = 0; i + hop < s.length; i += hop) {
    let sum = 0;
    for (let j = 0; j < hop; j++) sum += s[i + j] * s[i + j];
    e.push(Math.log1p((1e6 * sum) / hop));
  }
  const on = e.map((v, i) => Math.max(0, v - (e[i - 3] ?? v)));
  const perSec = SR / hop; // exact blocks per second (not quite 100), or the grid drifts over a minute
  const at = (t) => {
    const i = Math.round(t * perSec);
    return Math.max(on[i - 2] || 0, on[i - 1] || 0, on[i] || 0, on[i + 1] || 0, on[i + 2] || 0);
  };
  const score = (o) => {
    let a = 0, b = 0;
    for (let t = o; t < e.length / perSec - 1; t += g.period) (a += at(t)), (b += at(t + g.period / 2));
    return a / Math.max(1e-9, b);
  };
  let offset = g.offset, clarity = score(offset);
  if (clarity < 1) (offset = (offset + g.period / 2) % g.period), (clarity = score(offset));
  return {
    bpm: g.bpm,
    period: Math.round(g.period * 10000) / 10000,
    offset: Math.round(offset * 1000) / 1000,
    confidence: g.confidence,
    clarity: Math.round(clarity * 100) / 100,
  };
};

export const analyseMusic = async (force = false) => {
  let done = {};
  try {
    done = JSON.parse(fs.readFileSync(OUT, "utf8"));
  } catch {}
  const dir = path.join(PUBLIC, "music");
  let changed = false;
  for (const f of fs.readdirSync(dir).filter((x) => /\.(mp3|wav|m4a)$/i.test(x))) {
    if (done[f] && !force) continue;
    try {
      const samples = await decode(path.join(dir, f));
      done[f] = settlePhase(samples, analyse(onsets(samples)));
      changed = true;
    } catch (e) {
      console.warn("Beat analysis skipped for", f, e.message);
    }
  }
  if (changed) fs.writeFileSync(OUT, JSON.stringify(done, null, 2) + "\n");
  return { changed, beats: done };
};

if (process.argv[1] && process.argv[1].endsWith("beats.mjs")) {
  analyseMusic(process.argv.includes("--force")).then((r) => console.log(JSON.stringify(r.beats, null, 1)));
}
