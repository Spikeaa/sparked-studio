import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DATA } from "./paths.mjs";

/*
 * "My business": the facts about Sparked Connection that every post may use, kept up to date by Anna.
 * Services and prices, links, partnerships and news, upcoming events, and real testimonials.
 * Claude may use these facts but never invent others. Stored in data/business.json.
 */

const FILE = path.join(DATA, "business.json");
const blank = () => ({ about: "", services: "", website: "", booking: "", news: "", events: [], testimonials: [] });
let biz = (() => {
  try {
    return { ...blank(), ...JSON.parse(fs.readFileSync(FILE, "utf8")) };
  } catch {
    return blank();
  }
})();
const save = () => {
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(biz, null, 2));
  fs.renameSync(`${FILE}.tmp`, FILE);
};
const id = () => crypto.randomBytes(4).toString("hex");
const txt = (v, n) => String(v ?? "").trim().slice(0, n);

export const getBusiness = () => biz;

export const setBusiness = (b = {}) => {
  for (const k of ["about", "services", "news"]) if (k in b) biz[k] = txt(b[k], 3000);
  for (const k of ["website", "booking"]) if (k in b) biz[k] = txt(b[k], 300);
  if (Array.isArray(b.events))
    biz.events = b.events
      .map((e) => ({ id: e.id || id(), title: txt(e.title, 100), date: /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : "", details: txt(e.details, 600) }))
      .filter((e) => e.title)
      .slice(0, 30);
  if (Array.isArray(b.testimonials))
    biz.testimonials = b.testimonials
      .map((t) => ({ id: t.id || id(), quote: txt(t.quote, 600), who: txt(t.who, 80), used: Number(t.used) || 0 }))
      .filter((t) => t.quote)
      .slice(0, 100);
  save();
  return biz;
};

/** A testimonial was used in a post: count it, so Claude rotates through them. */
export const markTestimonialUsed = (tid) => {
  const t = biz.testimonials.find((x) => x.id === tid);
  if (!t) return;
  t.used = (t.used || 0) + 1;
  save();
};

const today = () => new Date().toISOString().slice(0, 10);
export const upcomingEvents = () => biz.events.filter((e) => !e.date || e.date >= today()).sort((a, b) => (a.date || "9") < (b.date || "9") ? -1 : 1);

/** The facts, written for Claude. */
export const businessBlock = () => {
  const lines = [];
  if (biz.about) lines.push(`About the business, in Anna's words:\n${biz.about}`);
  if (biz.services) lines.push(`Services and prices:\n${biz.services}`);
  if (biz.website) lines.push(`Website: ${biz.website}`);
  if (biz.booking) lines.push(`Where to book or apply: ${biz.booking}`);
  if (biz.news) lines.push(`Partnerships and news:\n${biz.news}`);
  const ev = upcomingEvents();
  if (ev.length) lines.push(`Upcoming events:\n${ev.map((e) => `- ${e.title}${e.date ? ` (${e.date})` : ""}${e.details ? `: ${e.details}` : ""}`).join("\n")}`);
  if (!lines.length) return "";
  return `ANNA'S BUSINESS (real facts you may use. Never invent other services, prices, results, partners or claims. Mention prices only if they are written here. At most one post per batch may mention an upcoming event, and only where it fits naturally.)
${lines.join("\n\n")}`;
};

/** Real testimonials, for testimonial posts. */
export const testimonialBlock = () =>
  biz.testimonials.length
    ? `TESTIMONIALS (real words from Anna's clients, who agreed to share them. Quote them EXACTLY. You may shorten with "…" but never change, add or reword anything. Never add a full name; use "who" exactly as written. Prefer the least used.)
${biz.testimonials.map((t) => `- id ${t.id} (used ${t.used || 0}x): "${t.quote}" — ${t.who || "a client"}`).join("\n")}`
    : "";
