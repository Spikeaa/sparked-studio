import { loadFont as loadSerif } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadSans } from "@remotion/google-fonts/Inter";

// Sparked Connection brand, taken from sparkedconnection.com
export const C = {
  navy: "#1C2B4A",
  navyDeep: "#111A2E",
  navy2: "#203560",
  slate: "#5C6B8A",
  cream: "#F8F5F1",
  berry: "#B2345E",
  rose: "#CE7E98",
  peach: "#F2A07B",
};

const serifFont = loadSerif("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });
const serifItalicFont = loadSerif("italic", { weights: ["500", "600"], subsets: ["latin"] });
const sansFont = loadSans("normal", { weights: ["400", "500", "600", "700", "800", "900"], subsets: ["latin"] });
export const serif = serifFont.fontFamily;
export const serifItalic = serifItalicFont.fontFamily;
export const sans = sansFont.fontFamily;
/** Resolves once every brand font has loaded, so text can be measured exactly. */
export const fontsReady = () => Promise.all([serifFont.waitUntilDone(), serifItalicFont.waitUntilDone(), sansFont.waitUntilDone()]);

export const HANDLE = "@sparked_connection";
export const BRAND = "Sparked Connection";

export const peachGradientText: React.CSSProperties = {
  backgroundImage: `linear-gradient(95deg, ${C.peach}, ${C.rose})`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
};

/* ---------- style options Anna can change per post ---------- */

export type Tone = "rose" | "peach" | "berry";
export type Pace = "slow" | "calm" | "lively";
export type Look = "navy" | "photo";
export type StyleProps = { tone?: Tone; pace?: Pace; look?: Look; sparkles?: boolean };

const TONES: Record<Tone, [string, string]> = {
  rose: [C.peach, C.rose],
  peach: ["#F7C9A8", C.peach],
  berry: ["#E7809F", C.berry],
};

/** Gradient text for the highlighted words. */
export const toneText = (tone: Tone = "rose"): React.CSSProperties => {
  const [a, b] = TONES[tone] || TONES.rose;
  return { backgroundImage: `linear-gradient(95deg, ${a}, ${b})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };
};
/**
 * The chosen colour theme as CSS variables, so every design follows it:
 * --acc (accent on light paper), --acc2 (start of the accent gradient), --glow (accent on dark or footage).
 * The three themes are kept clearly apart: pink, orange-peach and deep berry.
 */
const TONE_VARS: Record<Tone, { acc: string; acc2: string; glow: string }> = {
  rose: { acc: "#C9567F", acc2: "#F2A0B8", glow: "#F0A3BD" },
  peach: { acc: "#D2662F", acc2: "#F7C08F", glow: "#F6B17F" },
  berry: { acc: "#8E2049", acc2: "#D9577E", glow: "#E5739A" },
};
export const toneVars = (tone: Tone = "rose") => {
  const v = TONE_VARS[tone] || TONE_VARS.rose;
  return { "--acc": v.acc, "--acc2": v.acc2, "--glow": v.glow } as React.CSSProperties;
};
export const ACC = "var(--acc)";
export const ACC2 = "var(--acc2)";
export const GLOW = "var(--glow)";

/** Solid accent colour (for light backgrounds). */
export const toneSolid = (tone: Tone = "rose") => (tone === "peach" ? "#C86A3E" : tone === "berry" ? C.berry : "#B44A6E");
export const toneLine = (tone: Tone = "rose") => (TONES[tone] || TONES.rose)[1];

/** How much longer (or shorter) everything takes. */
export const paceFactor = (pace: Pace = "calm") => (pace === "slow" ? 1.3 : pace === "lively" ? 0.75 : 1);

export const italic: React.CSSProperties = { fontFamily: serifItalic, fontStyle: "italic" };
export const lining: React.CSSProperties = { fontVariantNumeric: "lining-nums" };

/** Shrink type as text gets longer so nothing overflows. */
export const fit = (text: string, base: number, comfortableChars: number, min = base * 0.55) => {
  const n = (text || "").length;
  if (n <= comfortableChars) return base;
  return Math.max(min, Math.round(base * Math.sqrt(comfortableChars / n)));
};
