/*
 * Shared by the whole-reel designs (notes, editorial, cinematic).
 * Every scene type is turned into plain content, so each design can draw it in its own way
 * without knowing about fifteen scene types. Statistics only ever show the library figures.
 */

export type Design = "bold" | "notes" | "editorial" | "cinematic" | "free";
export const DESIGNS: Design[] = ["bold", "notes", "editorial", "cinematic", "free"];

export type Content =
  | { kind: "statement"; kicker?: string; head: string; accent?: string; photo?: string; clip?: string; button?: string; quote?: boolean; hook?: boolean }
  | { kind: "list"; head: string; items: string[] }
  | { kind: "pair"; topLabel: string; top: string; bottomLabel: string; bottom: string; clip?: string }
  | { kind: "stat"; lead: string; value: string; unit?: string; label?: string; photo?: string; clip?: string }
  | { kind: "rows"; head: string; rows: { label: string; value: string }[]; unit?: string; clip?: string }
  | { kind: "outro"; line?: string };

/** Curly apostrophes and quotes. */
export const smart = (t?: string) =>
  String(t || "")
    .replace(/(\w)'(\w)/g, "$1’$2")
    .replace(/'/g, "’")
    .replace(/"(\S)/g, "“$1")
    .replace(/"/g, "”");

const decimals = (vals: (string | number)[]) => Math.max(0, ...vals.map((v) => (String(v).split(".")[1] || "").length));
const fmt = (v: number | string, dec: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-GB", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : String(v);
};

export const toContent = (s: any): Content => {
  switch (s.type) {
    case "hook":
      return { kind: "statement", head: smart(s.text), hook: true };
    case "title":
    case "card":
      return { kind: "statement", kicker: smart(s.kicker), head: smart(s.text), accent: smart(s.accent), photo: s.photo, clip: s.clip };
    case "quote":
      return { kind: "statement", head: smart(s.text), accent: smart(s.accent), photo: s.photo, clip: s.clip, quote: true };
    case "cta":
      return { kind: "statement", kicker: smart(s.kicker), head: smart(s.text), accent: smart(s.accent), button: smart(s.button), photo: s.photo, clip: s.clip };
    case "photo":
      return { kind: "statement", head: smart(s.text), photo: s.photo, clip: s.clip };
    case "polaroid":
      return { kind: "statement", kicker: smart(s.caption), head: smart(s.text || s.caption), photo: s.photo };
    case "list":
      return { kind: "list", head: smart(s.title), items: (s.items || []).map(smart) };
    case "split":
      return { kind: "pair", topLabel: smart(s.topLabel), top: smart(s.top), bottomLabel: smart(s.bottomLabel), bottom: smart(s.bottom), clip: s.clip };
    case "number":
      return { kind: "stat", lead: smart(s.lead), value: String(s.value), unit: s.unit, label: smart(s.label), photo: s.photo, clip: s.clip };
    case "hearts":
      return { kind: "stat", lead: smart(s.lead), value: `${s.filled} in ${s.total}`, label: smart(s.caption), clip: s.clip };
    case "bars": {
      const bars = (s.bars || []).slice(0, 4);
      const dec = decimals(bars.map((b: any) => b.value));
      return { kind: "rows", head: smart([s.title, s.accent].filter(Boolean).join(" ")), rows: bars.map((b: any) => ({ label: smart(b.label), value: fmt(b.value, dec) })), unit: s.unit, clip: s.clip };
    }
    case "line":
    case "change": {
      const pts = s.points || [];
      const ends = pts.length > 1 ? [pts[0], pts[pts.length - 1]] : pts;
      return { kind: "rows", head: smart(s.title), rows: ends.map((p: any) => ({ label: String(p.label), value: String(p.value) })), unit: s.unit, clip: s.clip };
    }
    case "outro":
    default:
      return { kind: "outro", line: smart(s.line) };
  }
};
