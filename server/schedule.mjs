import { getDb } from "./store.mjs";

/*
 * Picks the next free posting slot for an approved post.
 * A slot is a weekday + time for a platform. A post takes the earliest free future slot of its main
 * platform (Instagram, else Facebook, else LinkedIn), trying to avoid two posts of the same pillar back to back
 * and more than one client-seeking post a week.
 */

const pad = (n) => String(n).padStart(2, "0");
const localIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const weekKey = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return x.toDateString();
};

/** Upcoming slot times (next 6 weeks), each with the platforms that post at that time. */
const upcomingSlots = (slots, from = new Date()) => {
  const map = new Map();
  for (const [platform, list] of Object.entries(slots || {})) {
    for (const s of list || []) {
      const [hh, mm] = String(s.time || "19:00").split(":").map(Number);
      for (let w = 0; w < 42; w++) {
        const d = new Date(from);
        d.setDate(d.getDate() + w);
        if (d.getDay() !== Number(s.day)) continue;
        d.setHours(hh, mm || 0, 0, 0);
        if (d <= from) continue;
        const key = localIso(d);
        if (!map.has(key)) map.set(key, { at: key, date: d, platforms: new Set() });
        map.get(key).platforms.add(platform);
      }
    }
  }
  return [...map.values()].sort((a, b) => a.date - b.date);
};

export const assignSlot = (post) => {
  const db = getDb();
  const scheduled = db.posts.filter((p) => p.id !== post.id && p.status === "approved" && p.schedule?.at);
  const taken = new Set(scheduled.map((p) => p.schedule.at));
  // A post goes out to all its platforms at one time, following its main platform's posting times.
  const primary = post.platforms.includes("instagram") ? "instagram" : post.platforms.includes("facebook") ? "facebook" : post.platforms[0];
  const candidates = upcomingSlots(db.settings.slots).filter((s) => !taken.has(s.at) && s.platforms.has(primary));
  if (!candidates.length) return null;

  const ok = (slot) => {
    const before = scheduled.filter((p) => p.schedule.at < slot.at).sort((a, b) => (a.schedule.at < b.schedule.at ? 1 : -1))[0];
    if (before && before.pillar === post.pillar) return false;
    if (post.pillar === "client") {
      const wk = weekKey(slot.date);
      if (scheduled.some((p) => p.pillar === "client" && weekKey(new Date(p.schedule.at)) === wk)) return false;
    }
    return true;
  };

  const slot = candidates.find(ok) || candidates[0];
  return { at: slot.at, platforms: post.platforms };
};
