import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { BRAND, C, HANDLE, StyleProps, fit, italic, lining, sans, serif, toneSolid, toneText } from "./brand";
import { getLogo, Logo } from "./logo";

/* ---------- shared pieces ---------- */

export const Mark: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <div
    style={{
      position: "absolute",
      left: 96,
      right: 96,
      bottom: 76,
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      color: dark ? C.navy : C.cream,
    }}
  >
    {getLogo() ? <Logo height={64} maxWidth={420} onDark={!dark} style={{ padding: "8px 14px", borderRadius: 14 }} /> : <span style={{ fontFamily: serif, fontWeight: 600, fontSize: 40 }}>{BRAND}</span>}
    <span style={{ fontFamily: sans, fontWeight: 500, fontSize: 26, opacity: 0.7 }}>{HANDLE}</span>
  </div>
);

export const Kicker: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.rose }) => (
  <div
    style={{
      fontFamily: sans,
      fontWeight: 600,
      fontSize: 28,
      letterSpacing: "0.26em",
      textTransform: "uppercase",
      color,
      display: "flex",
      alignItems: "center",
      gap: 20,
    }}
  >
    <span style={{ width: 60, height: 3, backgroundColor: color, display: "inline-block", flex: "none" }} />
    {children}
  </div>
);

export const Photo: React.FC<{ file: string; position?: string; style?: React.CSSProperties }> = ({
  file,
  position = "50% 50%",
  style,
}) =>
  file ? (
    <Img
      src={staticFile(`photos/${file}`)}
      style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", objectPosition: position, ...style }}
    />
  ) : null;

/* ---------- 1. Quote over a photo ---------- */

export type QuotePhotoProps = { kicker: string; lead: string; accent: string; photo: string; photoPosition?: string } & StyleProps;

export const QuotePhoto: React.FC<QuotePhotoProps> = ({ kicker, lead, accent, photo, photoPosition, tone }) => (
  <AbsoluteFill style={{ backgroundColor: C.navyDeep }}>
    <Photo file={photo} position={photoPosition || "50% 40%"} />
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(180deg, rgba(17,26,46,0.2) 0%, rgba(17,26,46,0.45) 30%, rgba(17,26,46,0.9) 55%, rgba(17,26,46,0.97) 100%)",
      }}
    />
    <AbsoluteFill style={{ padding: "0 96px", justifyContent: "flex-end", paddingBottom: 200, gap: 30 }}>
      <Kicker>{kicker}</Kicker>
      <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(lead, 104, 42), lineHeight: 1.04, color: C.cream }}>
        {lead}
      </div>
      <div style={{ ...italic, fontWeight: 600, fontSize: fit(accent, 124, 18), lineHeight: 1.02, ...toneText(tone), paddingRight: 10 }}>
        {accent}
      </div>
    </AbsoluteFill>
    <Mark />
  </AbsoluteFill>
);

/* ---------- 2. Quote on cream ---------- */

export type QuoteCreamProps = { kicker: string; lead: string; accent: string; body: string } & StyleProps;

export const QuoteCream: React.FC<QuoteCreamProps> = ({ kicker, lead, accent, body, tone }) => (
  <AbsoluteFill style={{ backgroundColor: C.cream }}>
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 85% 12%, ${C.rose}2e 0%, transparent 45%), radial-gradient(circle at 10% 95%, ${C.peach}26 0%, transparent 45%)`,
      }}
    />
    <div style={{ position: "absolute", right: 70, top: 30, fontFamily: serif, fontSize: 520, lineHeight: 1, color: C.rose, opacity: 0.22 }}>
      “
    </div>
    <AbsoluteFill style={{ padding: "0 96px", justifyContent: "center", gap: 44 }}>
      <Kicker color={C.berry}>{kicker}</Kicker>
      <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(lead, 100, 40), lineHeight: 1.04, color: C.navy }}>{lead}</div>
      <div style={{ ...italic, fontWeight: 600, fontSize: fit(accent, 100, 30), lineHeight: 1.04, color: toneSolid(tone) }}>{accent}</div>
      <div style={{ width: 120, height: 4, backgroundColor: C.rose, borderRadius: 2 }} />
      {body ? (
        <div style={{ fontFamily: sans, fontSize: fit(body, 36, 150, 28), lineHeight: 1.45, color: "#3A4663", maxWidth: 840 }}>{body}</div>
      ) : null}
    </AbsoluteFill>
    <Mark dark />
  </AbsoluteFill>
);

/* ---------- 3. Advice list ---------- */

export type AdviceListProps = {
  kicker: string;
  titleLead: string;
  titleAccent: string;
  titleTail: string;
  items: { title: string; body: string }[];
} & StyleProps;

export const AdviceList: React.FC<AdviceListProps> = ({ kicker, titleLead, titleAccent, titleTail, items, tone }) => {
  const list = (items || []).slice(0, 4);
  const title = `${titleLead} ${titleAccent} ${titleTail}`;
  const dense = list.length >= 4;
  return (
    <AbsoluteFill style={{ backgroundColor: C.navyDeep }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 15% 8%, ${C.navy2} 0%, transparent 55%), radial-gradient(circle at 95% 90%, ${C.berry}40 0%, transparent 50%)`,
        }}
      />
      <AbsoluteFill style={{ padding: "120px 96px 0", gap: dense ? 50 : 66 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <Kicker>{kicker}</Kicker>
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(title, 96, 40), lineHeight: 1.03, color: C.cream, ...lining }}>
            {titleLead} <span style={{ ...italic, ...toneText(tone), paddingRight: 8 }}>{titleAccent}</span> {titleTail}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: dense ? 36 : 52 }}>
          {list.map((it, i) => (
            <div key={i} style={{ display: "flex", gap: 34, alignItems: "flex-start" }}>
              <div
                style={{
                  flex: "none",
                  width: dense ? 80 : 92,
                  height: dense ? 80 : 92,
                  borderRadius: "50%",
                  border: `2px solid ${C.peach}`,
                  display: "grid",
                  placeItems: "center",
                  ...italic,
                  fontWeight: 600,
                  fontSize: dense ? 46 : 54,
                  color: C.peach,
                  ...lining,
                }}
              >
                {i + 1}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
                <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(it.title, dense ? 50 : 58, 30), lineHeight: 1.06, color: C.cream }}>
                  {it.title}
                </div>
                <div style={{ fontFamily: sans, fontSize: dense ? 27 : 31, lineHeight: 1.42, color: "rgba(248,245,241,0.72)" }}>{it.body}</div>
              </div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
      <Mark />
    </AbsoluteFill>
  );
};

/* ---------- 4. Stat with insight ---------- */

export type StatCardProps = {
  kicker: string;
  statLead: string;
  value: string;
  unit: string;
  why: string;
  takeaway: string;
  source: string;
} & StyleProps;

export const StatCard: React.FC<StatCardProps> = ({ kicker, statLead, value, unit, why, takeaway, source, tone }) => (
  <AbsoluteFill style={{ backgroundColor: C.cream }}>
    <AbsoluteFill style={{ background: `radial-gradient(circle at 90% 14%, ${C.peach}33 0%, transparent 42%)` }} />
    <AbsoluteFill style={{ padding: "110px 96px 0", gap: 30 }}>
      <Kicker color={C.berry}>{kicker}</Kicker>
      <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(statLead, 64, 60), lineHeight: 1.1, color: C.navy }}>{statLead}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 22, marginTop: -16 }}>
        <span style={{ fontFamily: serif, fontWeight: 700, fontSize: fit(value, 230, 5, 140), lineHeight: 0.95, color: toneSolid(tone), ...lining }}>
          {value}
        </span>
        {unit ? <span style={{ fontFamily: serif, fontWeight: 500, fontSize: 54, color: C.navy }}>{unit}</span> : null}
      </div>
      <div style={{ width: 120, height: 4, backgroundColor: C.rose, borderRadius: 2 }} />
      <div style={{ fontFamily: sans, fontSize: fit(why, 36, 170, 28), lineHeight: 1.45, color: "#3A4663", maxWidth: 880 }}>{why}</div>
      <div style={{ ...italic, fontWeight: 600, fontSize: fit(takeaway, 52, 48, 38), lineHeight: 1.12, color: C.navy }}>{takeaway}</div>
      <div style={{ fontFamily: sans, fontSize: 23, color: "#6B7590" }}>Source: {source}</div>
    </AbsoluteFill>
    <Mark dark />
  </AbsoluteFill>
);

/* ---------- 5. Seeking a partner for my client ---------- */

export type ClientSeekingProps = {
  headline: string;
  accent: string;
  about: string[];
  lookingFor: string[];
  cta: string;
} & StyleProps;

const Bullets: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}>
    <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 24, letterSpacing: "0.2em", textTransform: "uppercase", color: C.berry }}>{title}</div>
    {(items || []).slice(0, 4).map((t, i) => (
      <div key={i} style={{ display: "flex", gap: 16, fontFamily: sans, fontSize: 32, lineHeight: 1.35, color: C.navy }}>
        <span style={{ color: C.rose, flex: "none" }}>♥</span>
        <span>{t}</span>
      </div>
    ))}
  </div>
);

export const ClientSeeking: React.FC<ClientSeekingProps> = ({ headline, accent, about, lookingFor, cta, tone }) => (
  <AbsoluteFill style={{ backgroundColor: C.cream }}>
    <AbsoluteFill
      style={{ background: `radial-gradient(circle at 12% 10%, ${C.rose}30 0%, transparent 45%), radial-gradient(circle at 92% 92%, ${C.peach}30 0%, transparent 45%)` }}
    />
    <AbsoluteFill style={{ padding: "110px 96px 0", gap: 44 }}>
      <Kicker color={C.berry}>Seeking for my client</Kicker>
      <div>
        <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(headline, 92, 34), lineHeight: 1.04, color: C.navy }}>{headline}</div>
        <div style={{ ...italic, fontWeight: 600, fontSize: fit(accent, 92, 26), lineHeight: 1.06, color: toneSolid(tone) }}>{accent}</div>
      </div>
      <div style={{ display: "flex", gap: 50, background: "#fff", borderRadius: 28, padding: "40px 44px", boxShadow: "0 8px 30px rgba(28,43,74,0.08)" }}>
        <Bullets title="About my client" items={about} />
        <Bullets title="Looking for" items={lookingFor} />
      </div>
      <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 34, color: C.navy }}>
        {cta} <span style={{ color: C.berry }}>→</span>
      </div>
    </AbsoluteFill>
    <Mark dark />
  </AbsoluteFill>
);

/* ---------- 6. Event flyer ---------- */

export type EventFlyerProps = {
  kicker: string;
  title: string;
  accent?: string;
  date: string;
  time?: string;
  place?: string;
  price?: string;
  cta: string;
  photo?: string;
} & StyleProps;

const Detail: React.FC<{ icon: React.ReactNode; text?: string }> = ({ icon, text }) =>
  text ? (
    <div style={{ display: "flex", alignItems: "center", gap: 22, fontFamily: sans, fontSize: fit(text, 38, 30), fontWeight: 500, color: C.navy }}>
      <span style={{ width: 54, height: 54, flex: "none", borderRadius: "50%", background: C.cream, display: "grid", placeItems: "center" }}>{icon}</span>
      {text}
    </div>
  ) : null;

const ic = (d: string, color: string) => (
  <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/** An event Anna is hosting: photo on top, then the name, and a card with when, where and how to book. */
export const EventFlyer: React.FC<EventFlyerProps> = ({ kicker, title, accent, date, time, place, price, cta, photo, tone }) => {
  const acc = toneSolid(tone);
  return (
    <AbsoluteFill style={{ backgroundColor: C.navyDeep }}>
      {photo ? <Photo file={photo} position="50% 35%" style={{ height: "58%" }} /> : null}
      <AbsoluteFill
        style={{ background: "linear-gradient(180deg, rgba(17,26,46,0.15) 0%, rgba(17,26,46,0.35) 25%, rgba(17,26,46,0.92) 50%, #111A2E 60%)" }}
      />
      <AbsoluteFill style={{ padding: "0 90px", justifyContent: "flex-end", paddingBottom: 170, gap: 26 }}>
        <Kicker color={C.peach}>{kicker}</Kicker>
        <div>
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(title, 100, 30), lineHeight: 1.02, color: C.cream }}>{title}</div>
          {accent ? <div style={{ ...italic, fontWeight: 600, fontSize: fit(accent, 84, 26), lineHeight: 1.08, ...toneText(tone), paddingRight: 10 }}>{accent}</div> : null}
        </div>
        <div style={{ background: "#fff", borderRadius: 30, padding: "34px 40px", display: "flex", flexDirection: "column", gap: 20, boxShadow: "0 16px 50px rgba(0,0,0,0.3)" }}>
          <Detail icon={ic("M3 5h18v16H3zM3 10h18M8 3v4M16 3v4", acc)} text={[date, time].filter(Boolean).join(" · ")} />
          <Detail icon={ic("M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", acc)} text={place} />
          <Detail icon={ic("M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01", acc)} text={price} />
          <div style={{ marginTop: 8, alignSelf: "flex-start", background: acc, color: "#fff", borderRadius: 999, padding: "18px 36px", fontFamily: sans, fontWeight: 700, fontSize: fit(cta, 34, 30) }}>{cta}</div>
        </div>
      </AbsoluteFill>
      <Mark />
    </AbsoluteFill>
  );
};

/* ---------- 7. Testimonial (a client's real words) ---------- */

export type TestimonialProps = { kicker: string; quote: string; who: string; note?: string; photo?: string } & StyleProps;

export const Testimonial: React.FC<TestimonialProps> = ({ kicker, quote, who, note, photo, tone }) => {
  const acc = toneSolid(tone);
  return (
    <AbsoluteFill style={{ backgroundColor: C.cream }}>
      {photo ? (
        <>
          <Photo file={photo} position="50% 40%" style={{ height: "34%" }} />
          <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(248,245,241,0) 18%, ${C.cream} 34%)` }} />
        </>
      ) : (
        <AbsoluteFill style={{ background: `radial-gradient(circle at 88% 8%, ${C.rose}33 0%, transparent 42%), radial-gradient(circle at 8% 96%, ${C.peach}2a 0%, transparent 45%)` }} />
      )}
      <AbsoluteFill style={{ padding: `${photo ? 400 : 150}px 96px 170px`, justifyContent: "center", gap: 34 }}>
        <Kicker color={acc}>{kicker}</Kicker>
        <div style={{ fontFamily: serif, fontSize: 260, lineHeight: 0.6, height: 110, color: acc, opacity: 0.9 }}>“</div>
        <div style={{ ...italic, fontWeight: 500, fontSize: fit(quote, 76, 90, 40), lineHeight: 1.22, color: C.navy }}>{quote}</div>
        <div style={{ display: "flex", gap: 10 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <svg key={i} width={34} height={34} viewBox="0 0 24 24">
              <path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill={acc} />
            </svg>
          ))}
        </div>
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 34, color: C.navy }}>
          — {who}
          {note ? <span style={{ fontWeight: 400, color: "#5C6B8A" }}>{`  ·  ${note}`}</span> : null}
        </div>
      </AbsoluteFill>
      <Mark dark />
    </AbsoluteFill>
  );
};

/* ---------- 8. Carousel (swipeable: cover, one idea per slide, then save/share) ---------- */

export type CarouselProps = {
  kicker: string;
  title: string;
  accent?: string;
  items: { title: string; body: string }[];
  cta: string;
  photo?: string;
  page?: number;
} & StyleProps;

export const carouselPages = (p: { items?: unknown[] }) => (Array.isArray(p.items) ? p.items.length : 0) + 2;

const Dots: React.FC<{ n: number; at: number; dark?: boolean; acc: string }> = ({ n, at, dark, acc }) => (
  <div style={{ position: "absolute", top: 70, right: 90, display: "flex", alignItems: "center", gap: 10 }}>
    {Array.from({ length: n }).map((_, i) => (
      <span key={i} style={{ width: i === at ? 26 : 9, height: 9, borderRadius: 9, background: i === at ? acc : dark ? "#1C2B4A33" : "#ffffff55" }} />
    ))}
  </div>
);

export const Carousel: React.FC<CarouselProps> = (p) => {
  const { kicker, title, accent, items = [], cta, photo, tone } = p;
  const n = carouselPages(p);
  const page = Math.max(0, Math.min(n - 1, Number(p.page) || 0));
  const acc = toneSolid(tone);

  if (page === 0)
    return (
      <AbsoluteFill style={{ backgroundColor: C.navyDeep }}>
        {photo ? <Photo file={photo} position="50% 40%" /> : null}
        <AbsoluteFill
          style={{
            background: photo
              ? "linear-gradient(180deg, rgba(17,26,46,0.25) 0%, rgba(17,26,46,0.55) 35%, rgba(17,26,46,0.95) 70%)"
              : `radial-gradient(circle at 80% 10%, ${C.navy2} 0%, ${C.navyDeep} 70%)`,
          }}
        />
        <Dots n={n} at={0} acc={C.peach} />
        <AbsoluteFill style={{ padding: "0 96px", justifyContent: "flex-end", paddingBottom: 230, gap: 28 }}>
          <Kicker color={C.peach}>{kicker}</Kicker>
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(title, 116, 30, 60), lineHeight: 1.02, color: C.cream }}>{title}</div>
          {accent ? <div style={{ ...italic, fontWeight: 600, fontSize: fit(accent, 96, 24, 50), lineHeight: 1.05, ...toneText(tone), paddingRight: 10 }}>{accent}</div> : null}
          <div style={{ marginTop: 14, fontFamily: sans, fontWeight: 600, fontSize: 30, color: C.cream, opacity: 0.85, display: "flex", alignItems: "center", gap: 14 }}>
            Swipe <span style={{ fontSize: 40 }}>→</span>
          </div>
        </AbsoluteFill>
        <Mark />
      </AbsoluteFill>
    );

  if (page === n - 1)
    return (
      <AbsoluteFill style={{ backgroundColor: C.navy }}>
        <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 35%, ${C.navy2} 0%, ${C.navyDeep} 75%)` }} />
        <Dots n={n} at={page} acc={C.peach} />
        <AbsoluteFill style={{ padding: "0 110px", justifyContent: "center", alignItems: "center", textAlign: "center", gap: 36 }}>
          <svg width={120} height={108} viewBox="-70 -70 140 120">
            <path d="M0 30 C-40 0 -58 -32 -32 -50 C-16 -60 0 -50 0 -36 C0 -50 16 -60 32 -50 C58 -32 40 0 0 30 Z" fill="none" stroke={C.peach} strokeWidth={5} />
          </svg>
          <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(cta, 92, 26, 54), lineHeight: 1.08, color: C.cream }}>{cta}</div>
          <div style={{ fontFamily: sans, fontSize: 32, color: "rgba(248,245,241,0.75)", lineHeight: 1.5 }}>Save it for later · Share it with a friend</div>
        </AbsoluteFill>
        <Mark />
      </AbsoluteFill>
    );

  const it = items[page - 1] || { title: "", body: "" };
  return (
    <AbsoluteFill style={{ backgroundColor: C.cream }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 90% 6%, ${C.rose}26 0%, transparent 40%)` }} />
      <Dots n={n} at={page} dark acc={acc} />
      <AbsoluteFill style={{ padding: "0 96px", justifyContent: "center", gap: 34 }}>
        <div style={{ fontFamily: serif, fontWeight: 600, fontSize: 170, lineHeight: 0.9, color: acc, ...lining }}>{String(page).padStart(2, "0")}</div>
        <div style={{ fontFamily: serif, fontWeight: 600, fontSize: fit(it.title, 92, 26, 56), lineHeight: 1.06, color: C.navy }}>{it.title}</div>
        <div style={{ width: 110, height: 4, backgroundColor: acc, borderRadius: 2 }} />
        {it.body ? <div style={{ fontFamily: sans, fontSize: fit(it.body, 42, 110, 32), lineHeight: 1.5, color: "#3A4663", maxWidth: 860 }}>{it.body}</div> : null}
      </AbsoluteFill>
      {page < n - 2 ? <div style={{ position: "absolute", bottom: 170, right: 96, fontFamily: sans, fontWeight: 600, fontSize: 26, color: acc }}>Keep swiping →</div> : null}
      <Mark dark />
    </AbsoluteFill>
  );
};
