/* Sparked Studio front end. Plain JS, no build step. */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nl = (s) => esc(s).replace(/\n/g, "<br>");

const PLATFORMS = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn", tiktok: "TikTok" };
const PSHORT = { instagram: "IG", facebook: "FB", linkedin: "in", tiktok: "TT" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TEMPLATE_LABEL = {
  "quote-photo": "Quote",
  "quote-cream": "Quote",
  "advice-list": "Advice",
  "stat-card": "Stat",
  "client-seeking": "Client",
  "event-flyer": "Event",
  carousel: "Carousel",
  "testimonial-card": "Testimonial",
  "calm-stat-reel": "Reel · Stat",
  "quote-reel": "Reel · Quote",
  "story-reel": "Reel",
};
const PILLAR_CHIPS = [
  ["quote", "Inspirational quotes"],
  ["advice", "Relationship advice"],
  ["self-love", "Self-love"],
  ["stat", "Stats with insight"],
  ["dates", "London date ideas"],
  ["client", "Seeking a partner for my client"],
  ["event", "An event I'm hosting"],
  ["testimonial", "A client's kind words"],
];
const PENDING = ["queued", "rendering", "changing"];

let S = { posts: [], batches: [], settings: { slots: {} }, voice: { notes: [], log: [] }, style: { settings: null, history: [] }, posting: { mode: "test", hasKey: false, accounts: {}, accountList: [] }, claude: true, busy: false, customPillars: [], photos: [], templates: [] };
let view = "create";
let reviewFilter = "all";
let weekOffset = 0;
const AUTO_STYLE = { pace: "auto", look: "photo", tone: "auto", sparkles: "auto", design: "mix", feel: "auto", withMusic: "auto" };
let form = loadForm();
let modal = null; // { id, tab, draft, platforms, mode }

function loadForm() {
  try {
    const f = JSON.parse(localStorage.getItem("sparked-form"));
    if (f && f.mix) return { ...f, styleV: 2, style: f.styleV === 2 ? { ...AUTO_STYLE, ...(f.style || {}) } : { ...AUTO_STYLE } };
  } catch {}
  return { count: 6, format: "mix", mix: ["quote", "advice", "self-love", "stat"], topic: "", clientBrief: "", styleV: 2, style: { ...AUTO_STYLE } };
}
function saveForm() {
  try { localStorage.setItem("sparked-form", JSON.stringify(form)); } catch {}
}

/* ---------------- data ---------------- */

async function call(method, url, body) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

let pollTimer;
let startedAt = null;
let offline = false;
async function refresh() {
  clearTimeout(pollTimer);
  try {
    S = await call("GET", "/api/state");
    // the studio restarted (after a change was kept or undone): load the new version of the screens
    if (startedAt && S.startedAt !== startedAt) return location.reload();
    startedAt = S.startedAt;
    if (offline) toast("Back again");
    offline = false;
    paint();
  } catch (e) {
    if (!offline) toast("Sparked Studio is restarting…");
    offline = true;
    pollTimer = setTimeout(refresh, 1500);
    return;
  }
  const working = (S.changes || []).some((c) => ["queued", "snapshot", "working", "testing"].includes(c.status)) || S.busy || S.posts.some((p) => PENDING.includes(p.status)) || S.batches.some((b) => b.status === "working" || b.status === "rendering") || (S.mine || []).some((m) => m.status !== "ready" && m.status !== "failed") || uploading > 0;
  pollTimer = setTimeout(refresh, working ? 2000 : 10000);
}

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), 3200);
}

const media = (f) => (f ? `/media/${encodeURIComponent(f)}` : "");
const byNewest = (a, b) => (a.createdAt < b.createdAt ? 1 : -1);
const fmtWhen = (at) => {
  const d = new Date(at);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};
const firstCaption = (p) => p.captions?.instagram || p.captions?.facebook || p.captions?.linkedin || "";

/* ---------------- painting ---------------- */

function paint() {
  const review = S.posts.filter((p) => p.status === "review").length;
  const nr = $("#n-review");
  nr.hidden = !review;
  nr.textContent = review;
  $("#n-approved").textContent = S.posts.filter((p) => p.status === "approved").length || "";
  $("#n-test").hidden = S.posting?.mode !== "test";
  $("#n-help").hidden = !(S.changes || []).some((c) => ["queued", "snapshot", "working", "testing"].includes(c.status));
  paintHealth();
  $$("#nav a[data-view]").forEach((a) => a.classList.toggle("on", a.dataset.view === view));

  if (!$("#main").dataset.view || $("#main").dataset.view !== view) renderView();
  else updateView();
  if (modal) paintModal(false);
}

function renderView() {
  const m = $("#main");
  m.dataset.view = view;
  m.innerHTML = { create: createView, review: reviewView, approved: approvedView, calendar: calendarView, voice: voiceView, style: styleView, settings: settingsView, media: mediaView, business: businessView, help: helpView, guide: guideView }[view]();
  updateView();
}

function updateView() {
  if (view === "create") {
    $("#batch").innerHTML = batchSection();
    $("#voice-mini-notes").innerHTML = voiceMiniNotes();
    $("#gen-btn").disabled = !S.claude;
  }
  if (view === "review") $("#review-grid").innerHTML = reviewGrid();
  if (view === "approved") $("#approved-list").innerHTML = approvedList();
  if (view === "calendar") $("#cal").innerHTML = calendarBody();
  if (view === "voice") {
    $("#voice-notes").innerHTML = voiceNotes();
    $("#voice-tidy").innerHTML = voiceTidy();
    $("#voice-log").innerHTML = voiceLog();
  }
  if (view === "style") $("#style-body").innerHTML = styleBody();
  if (view === "media" && !$("#media-body").contains(document.activeElement)) $("#media-body").innerHTML = mediaBody();
  if (view === "business" && !bizDirty && !$("#biz-body").contains(document.activeElement)) $("#biz-body").innerHTML = businessBody();
  if (view === "help") $("#help-history").innerHTML = helpHistory();
  if (view === "settings" && !$("#settings-body").contains(document.activeElement)) $("#settings-body").innerHTML = settingsBody();
  if ((view === "approved" || view === "calendar") && $("#test-banner")) $("#test-banner").innerHTML = testBanner();
}

/* ---------------- post card ---------------- */

function postCard(p) {
  const label = TEMPLATE_LABEL[p.template] || p.template;
  let thumb;
  if (PENDING.includes(p.status)) {
    const pct = p.progress ? Math.round(p.progress * 100) : null;
    const msg = p.status === "changing" ? "Making your changes…" : p.status === "queued" ? "Waiting to be made…" : p.kind === "reel" ? "Rendering the reel…" : "Designing…";
    thumb = `<div class="busy"><div class="spinner"></div>${msg}${pct !== null && p.kind === "reel" ? `<div class="bar"><span style="width:${pct}%"></span></div>` : ""}</div>`;
  } else if (p.media?.thumb) {
    thumb = `<img src="${media(p.media.thumb)}" alt="" loading="lazy">${p.media.files?.length > 1 ? `<span class="dur">1/${p.media.files.length}</span>` : ""}${p.kind === "reel" ? `<div class="play"><i>▶</i></div>${p.template === "story-reel" ? "" : `<span class="dur">${p.template === "quote-reel" ? "0:12" : "0:22"}</span>`}` : ""}`;
  } else {
    thumb = `<div class="busy">No preview yet</div>`;
  }
  const lastNote = p.notes?.length ? p.notes[p.notes.length - 1].text : "";
  let actions;
  if (p.status === "review")
    actions = `<button class="ok" data-act="approve" data-id="${p.id}">Approve</button><button class="ed" data-act="open-change" data-id="${p.id}">Change</button><button class="x" title="Skip" data-act="open-reject" data-id="${p.id}">✕</button>`;
  else if (p.status === "approved")
    actions = `<button class="ok done" data-act="open" data-id="${p.id}">✓ Approved</button>`;
  else if (p.status === "rejected")
    actions = `<button class="ed" data-act="restore" data-id="${p.id}">Bring back</button><button class="x" title="Delete" data-act="delete" data-id="${p.id}">🗑</button>`;
  else if (p.status === "failed")
    actions = `<button class="ed" data-act="retry" data-id="${p.id}">Retry</button><button class="x" title="Delete" data-act="delete" data-id="${p.id}">🗑</button>`;
  else actions = `<button class="ed" disabled>${p.status === "changing" ? "↻ Remaking…" : "Working…"}</button>`;

  return `<div class="post ${p.status === "approved" ? "approved" : ""}">
    <div class="thumb ${p.kind}" data-act="open" data-id="${p.id}">${thumb}<span class="tag">${esc(label)}</span></div>
    <div class="body">
      ${p.status === "failed" ? `<div class="err">${esc(p.error || "Something went wrong.")}</div>` : ""}
      ${p.status === "changing" && lastNote ? `<div class="note"><b>Your note</b>${esc(lastNote)}</div>` : `<div class="cap">${esc(firstCaption(p))}</div>`}
      <div class="plats">${(p.platforms || []).map((pl) => `<span class="plat ${pl}">${PSHORT[pl]}</span>`).join("")}</div>
      ${p.status === "approved" && p.schedule?.at ? `<div class="when">📅 ${fmtWhen(p.schedule.at)}</div>` : ""}
      ${p.igMusic ? `<div class="igm-card">🎵 ${esc(p.igMusic.title)}${p.igMusic.artist && !String(p.igMusic.id).startsWith("sample-") ? ` · ${esc(p.igMusic.artist)}` : ""}</div>` : ""}
      ${p.status === "approved" ? postingBadge(p) : ""}
      <div class="acts">${actions}</div>
    </div>
  </div>`;
}

/* ---------------- create ---------------- */

function createView() {
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const waiting = S.posts.filter((p) => p.status === "review").length;
  const fill = ((form.count - 1) / 9) * 100;
  return `
  <header class="page">
    <div><h1>${greet}, <i>Anna</i></h1><p>Choose what you'd like, then approve the ones you love.</p></div>
    <div class="chip-note">${waiting ? `${waiting} waiting for you` : "Nothing waiting for review"}</div>
  </header>
  ${S.claude ? "" : `<div class="warn">Claude isn't set up on this computer yet. Install the Claude desktop app and sign in, then restart Sparked Studio.</div>`}
  <div class="row">
    <div class="card gen">
      <div class="stack">
        <div><h2>Create new posts</h2><div class="sub">Made in your colours, your voice, at a calm pace.</div></div>
        <div>
          <div class="lbl"><span>How many posts</span><span class="count" id="count-out">${form.count}<small>post${form.count > 1 ? "s" : ""}</small></span></div>
          <input type="range" id="count" min="1" max="10" step="1" value="${form.count}" style="--fill:${fill}%">
          <div class="ticks">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<span>${n}</span>`).join("")}</div>
        </div>
        <div>
          <div class="lbl"><span>Format</span></div>
          <div class="seg" id="format">${[["images", "Images"], ["reels", "Reels"], ["mix", "Mix of both"]].map(([k, l]) => `<button data-v="${k}" class="${form.format === k ? "on" : ""}">${l}</button>`).join("")}</div>
          <div class="hint" style="margin-top:8px">Images take seconds. Each reel takes a minute or two.</div>
        </div>
      </div>
      <div class="stack">
        <div>
          <div class="lbl"><span>What to include</span></div>
          <div class="chips" id="mix">${chipsHtml()}</div>
        </div>
        <div id="client-box" ${form.mix.includes("client") ? "" : "hidden"}>
          <div class="lbl"><span>About your client</span></div>
          <textarea id="client-brief" placeholder="e.g. Woman, early 40s, North London, architect, loves galleries and walking. Looking for a kind man 40–50 who wants a family.">${esc(form.clientBrief)}</textarea>
          <div class="hint" style="margin-top:6px">No names. Only what you're happy to share publicly.</div>
        </div>
        <div id="event-box" ${form.mix.includes("event") ? "" : "hidden"}>
          <div class="lbl"><span>About your event</span></div>
          <textarea id="event-brief" placeholder="e.g. Singles Supper Club, Friday 12 December, 7pm, The Ivy Chelsea Garden, £45 with a glass of fizz. Book at sparkedconnection.co.uk/events">${esc(form.eventBrief || "")}</textarea>
          ${upcomingEventChips()}
          <div class="hint" style="margin-top:6px">What, when, where, the price and how to book. I'll use exactly what you write here and make you a flyer.</div>
        </div>
        <div>
          <div class="lbl"><span>Anything specific? (optional)</span></div>
          <input type="text" class="field" id="topic" placeholder="e.g. Christmas loneliness, being single over the holidays" value="${esc(form.topic)}">
        </div>
      </div>
      <div class="gen-wide" id="style-box">${styleControls(form.style, form.format !== "images", "form")}</div>
      <div class="gen-wide"><button class="btn" id="gen-btn">✦ Create ${form.count} post${form.count > 1 ? "s" : ""}</button></div>
    </div>
    <div class="card voice-mini">${voiceMini()}</div>
  </div>
  <div class="card" id="batch"></div>`;
}

function voiceMini() {
  return `<div class="vm-head"><h2>Voice of Anna</h2><span class="link" data-go="voice">See all</span></div>
    <div class="sub">Tell me what you liked, what you didn't, or an idea. I'll remember.</div>
    ${talkBox("mini")}
    <div id="voice-mini-notes"></div>`;
}

function voiceMiniNotes() {
  const latest = [...S.voice.notes].reverse().slice(0, 4);
  return latest.length
    ? `<div class="vm-notes">${latest.map((n) => `<div class="vnote ${n.kind}"><span class="vk">${KIND[n.kind]?.icon || "♡"}</span><span>${esc(n.text)}</span></div>`).join("")}</div>`
    : "";
}

function batchSection() {
  const batch = [...S.batches].reverse()[0];
  const open = S.posts.filter((p) => ["review", ...PENDING, "failed"].includes(p.status)).sort(byNewest);
  let status = "";
  if (batch?.status === "working") status = `<div class="busy" style="position:static;padding:30px;border-radius:14px"><div class="spinner"></div>Claude is writing ${batch.request.count} post${batch.request.count > 1 ? "s" : ""} for you… this takes about a minute.</div>`;
  if (batch?.status === "failed") status = `<div class="err" style="margin-bottom:14px">${esc(batch.error || "That batch didn't work. Please try again.")}</div>`;
  return `<div class="rev-head"><div><h2>Ready for review</h2><div class="sub" style="margin:0">Approve, ask for changes, or skip. Your notes teach the next batch.</div></div></div>
    ${status}
    ${open.length ? `<div class="grid" style="${status && batch?.status === "working" ? "margin-top:18px" : ""}">${open.map(postCard).join("")}</div>` : batch?.status === "working" ? "" : `<div class="empty">Nothing to review. Choose how many posts you'd like above and press Create.</div>`}`;
}

/* ---------------- content types (built-in + her own) ---------------- */

function chipsHtml() {
  const builtIn = PILLAR_CHIPS.map(([k, l]) => `<button class="chip ${form.mix.includes(k) ? "on" : ""}" data-v="${k}">${l}</button>`);
  const mine = (S.customPillars || []).map(
    (c) => `<span class="chip mine ${form.mix.includes(c.id) ? "on" : ""}" data-v="${c.id}">${esc(c.label)}<button class="chip-x" title="Remove" data-delpillar="${c.id}">×</button></span>`,
  );
  return [...builtIn, ...mine, `<span class="add-chip" id="add-chip"><input type="text" id="new-pillar" maxlength="60" placeholder="+ Add your own…"><button data-addpillar title="Add">Add</button></span>`].join("");
}

async function addPillar() {
  const input = $("#new-pillar");
  const label = input.value.trim();
  if (!label) return input.focus();
  try {
    const { customPillars } = await call("POST", "/api/pillars", { label });
    S.customPillars = customPillars;
    const added = customPillars.find((c) => c.label.toLowerCase() === label.toLowerCase());
    if (added && !form.mix.includes(added.id)) form.mix.push(added.id);
    saveForm();
    $("#mix").innerHTML = chipsHtml();
    toast(`Added “${label}”. It's saved for next time.`);
  } catch (e) {
    toast(e.message);
  }
}

/* ---------------- style controls (create page + editor) ---------------- */

const TONES = { rose: "Rose", peach: "Peach", berry: "Berry" };
const DESIGN_OPTS = [["free", "Free"], ["bold", "Bold"], ["notes", "Notes & texts"], ["editorial", "Magazine"], ["cinematic", "Cinematic"]];
const FEEL_OPTS = [["warm", "Warm"], ["witty", "Witty"], ["funny", "Funny"], ["contemplative", "Contemplative"], ["uplifting", "Uplifting"]];
const FEEL_HINT = {
  auto: "Feel: a mix of the tones of voice you like (see My style).",
  warm: "Warm: wise and kind, like a friend who knows love well.",
  witty: "Witty: clever and playful, a neat twist of words.",
  funny: "Funny: light, relatable dating truths that make people laugh.",
  contemplative: "Contemplative: quiet, thoughtful lines that make people pause.",
  uplifting: "Uplifting: hopeful, leaves people braver about love.",
};
const DESIGN_DESC = {
  mix: "A mix of the looks you like",
  bold: "Big words, brand colours, numbers that roll",
  notes: "Looks like your iPhone notes and texts",
  editorial: "An elegant printed magazine page",
  cinematic: "A short film with footage and few words",
  free: "Designed fresh for every reel, from your feedback and inspiration",
};
/** "Make it like this": pick one of her inspiration examples for this batch (its reels use the Free design). */
function inspirationPicker() {
  const insp = (S.mine || []).filter((m) => m.use === "inspiration" && m.status === "ready");
  if (!insp.length) return "";
  const cur = form.inspiration || "";
  const thumb = (m) => (m.kind === "photo" ? `/photos/${encodeURIComponent(m.file)}` : `/videos/${encodeURIComponent(m.poster)}`);
  return `<div class="srow top"><span class="mini">Make it like</span><div class="insp-pick">
    <button class="ipick ${!cur ? "on" : ""}" data-insp="">No example</button>
    ${insp.map((m) => `<button class="ipick ${cur === m.id ? "on" : ""}" data-insp="${m.id}" title="${esc(m.describes)}"><img src="${thumb(m)}" alt="">${esc(m.title || "Inspiration")}</button>`).join("")}
  </div></div>`;
}

/** The reel designs as picture cards, so it's clear what each one looks like. */
function designCards(cur) {
  const card = (v, l, img) => `<button class="dcard ${cur === v ? "on" : ""}" data-style="design" data-val="${v}" data-scope="form" title="${DESIGN_DESC[v]}">
      ${img ? `<img src="img/design-${v}.jpg" alt="">` : `<span class="dmix">${DESIGN_OPTS.map(([d]) => `<img src="img/design-${d}.jpg" alt="">`).join("")}</span>`}
      <b>${l}</b></button>`;
  return `<div class="srow top"><span class="mini">Reel design</span><div class="dcards">${card("mix", "My style", false)}${DESIGN_OPTS.map(([v, l]) => card(v, l, true)).join("")}</div></div>
    <div class="hint design-hint">${DESIGN_DESC[cur] || DESIGN_DESC.mix}.</div>`;
}

function styleControls(style, video, scope) {
  const seg = (key, opts) =>
    `<div class="seg mini-seg">${opts.map(([v, l]) => `<button data-style="${key}" data-val="${v}" data-scope="${scope}" class="${style[key] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const form = scope === "form";
  const auto = form ? [["auto", "My style"]] : [];
  return `<div class="lbl"><span>Style</span>${form ? `<span class="link" data-go="style" style="text-transform:none;letter-spacing:0">“My style” = what you've taught me</span>` : ""}</div>
    <div class="style-grid">
      <div class="srow"><span class="mini">Colour</span><div class="swatches">${form ? `<button class="sw-auto ${style.tone === "auto" ? "on" : ""}" data-style="tone" data-val="auto" data-scope="form">My style</button>` : ""}${Object.entries(TONES)
        .map(([v, l]) => `<button title="${l}" class="swl ${style.tone === v ? "on" : ""}" data-style="tone" data-val="${v}" data-scope="${scope}"><span class="sw ${v}"></span>${l}</button>`)
        .join("")}</div></div>
      ${form ? `<div class="srow"><span class="mini">Feel</span>${seg("feel", [...auto, ...FEEL_OPTS])}</div>
      <div class="hint feel-hint">${FEEL_HINT[style.feel] || FEEL_HINT.auto}</div>` : ""}
      ${
        video
          ? `<div class="srow"><span class="mini">Reel pace</span>${seg("pace", [...auto, ["slow", "Slow"], ["calm", "Calm"], ["lively", "Lively"]])}</div>
             ${form ? designCards(style.design) + inspirationPicker() : `<div class="srow"><span class="mini">Reel design</span>${seg("design", DESIGN_OPTS)}</div>`}
             <div class="srow"><span class="mini">Music</span>${seg("withMusic", [...auto, [true, "With music"], [false, "No music"]])}</div>
             <div class="srow"><span class="mini">Reel look</span>${seg("look", [["photo", "Photos"], ["navy", "Navy"]])}</div>
             <div class="srow"><span class="mini">Sparkles</span>${seg("sparkles", [...auto, [true, "On"], [false, "Off"]])}</div>`
          : ""
      }
    </div>`;
}

/* ---------------- post editor (a real studio, without Claude) ---------------- */

const FIELD_LABEL = {
  kicker: "Small label",
  lead: "Main line",
  accent: "Highlighted line",
  body: "Paragraph",
  titleLead: "Title start",
  titleAccent: "Highlighted words",
  titleTail: "Title end",
  items: "Points",
  title: "Title",
  quote: "Their words (keep exactly as they said it)",
  who: "Who said it",
  note: "Small note",
  date: "Date",
  time: "Time",
  place: "Where",
  price: "Price",
  statLead: "Lead-in sentence",
  value: "Number",
  unit: "Unit",
  why: "The why",
  takeaway: "Closing line",
  source: "Source",
  hook: "Opening question",
  headline: "Headline",
  cta: "Call to action",
  about: "About my client",
  lookingFor: "Looking for",
  photo: "Photo",
  photos: "Photos",
  music: "Music",
};
const LONG = new Set(["why", "body"]);

function editorHtml(p) {
  const tpl = S.templates.find((t) => t.id === p.template) || { props: {} };
  const e = modal.edit;
  const fields = Object.keys(tpl.props).filter((key) => key !== "testimonialId").map((key) => {
    const label = `<div class="lbl"><span>${FIELD_LABEL[key] || key}</span></div>`;
    const val = e.props[key];
    if (key === "items")
      return `<div>${label}<div class="items">${(val || [])
        .map(
          (it, i) => `<div class="item"><span class="num">${i + 1}</span><div class="item-fields">
            <input type="text" data-item="${i}" data-part="title" value="${esc(it.title)}" placeholder="Point">
            <input type="text" data-item="${i}" data-part="body" value="${esc(it.body)}" placeholder="One line about it"></div>
            ${(val || []).length > 2 ? `<button class="mini-x" data-rmitem="${i}" title="Remove">×</button>` : ""}</div>`,
        )
        .join("")}</div>${(val || []).length < (p.template === "carousel" ? 6 : 4) ? `<button class="btn small ghost" data-additem style="margin-top:8px">+ Add ${p.template === "carousel" ? "a slide" : "a point"}</button>` : ""}</div>`;
    if (key === "about" || key === "lookingFor")
      return `<div>${label}${[0, 1, 2].map((i) => `<input type="text" data-list="${key}" data-idx="${i}" value="${esc((val || [])[i] || "")}" style="margin-bottom:6px">`).join("")}</div>`;
    if (key === "scenes") return scenesEditor(val || []);
    if (key === "music")
      return `<div>${label}<select data-field="music">${(S.music || [])
        .map((m) => `<option value="${m.file}" ${val === m.file ? "selected" : ""}>${esc(m.title)} · ${esc(m.mood)}</option>`)
        .join("")}</select></div>`;
    if (key === "photo" || key === "photos") {
      const multi = key === "photos";
      const chosen = multi ? e.photos : [e.props.photo];
      return `<div>${label.replace("</span></div>", multi ? ` <em class="hint">(pick up to 4, in order)</em></span></div>` : "</span></div>")}
        <div class="picker">${S.photos
          .map((ph) => {
            const n = chosen.indexOf(ph.file);
            return `<button class="pick ${n >= 0 ? "on" : ""}" data-pick="${ph.file}" data-multi="${multi ? 1 : 0}" title="${esc(ph.describes)}"><img src="/photos/${encodeURIComponent(ph.file)}" loading="lazy" alt="">${n >= 0 && multi ? `<b>${n + 1}</b>` : ""}</button>`;
          })
          .join("")}</div></div>`;
    }
    return `<div>${label}${LONG.has(key) ? `<textarea data-field="${key}">${esc(val)}</textarea>` : `<input type="text" data-field="${key}" value="${esc(val)}">`}</div>`;
  });
  const isReel = p.kind === "reel";
  const style = { ...e.style };
  return `<div class="editor">
      ${fields.join("")}
      <div>${styleControls(style, isReel, "edit").replace(p.template === "quote-reel" ? /<div class="srow"><span class="mini">Reel look<\/span>[\s\S]*?<\/div><\/div>/ : /^$/, "")}</div>
      <div class="btnrow sticky-acts"><button class="btn small" data-m="save-edit">Save & update preview</button><button class="btn small ghost" data-m="mode-view">Cancel</button></div>
      <div class="hint">Changes are applied straight away. ${isReel ? "Reels take a minute or two to re-render." : "Images update in a few seconds."}</div>
    </div>`;
}

const SCENE_NAME = {
  layout: "Free layout",
  title: "Opening line",
  quote: "Quote",
  photo: "Photo moment",
  list: "Points",
  split: "Myth and truth",
  number: "Number",
  bars: "Bar chart",
  line: "Line chart",
  hearts: "Hearts",
  polaroid: "Polaroid",
  card: "Paper card",
  hook: "Opening hook",
  change: "Then and now",
  cta: "Call to action",
  outro: "End card",
};
const SCENE_FIELDS = {
  title: [["kicker", "Small label"], ["text", "Main line"], ["accent", "Highlighted line"]],
  quote: [["text", "Quote"], ["accent", "Highlighted line"]],
  photo: [["text", "Line"]],
  list: [["title", "Title"]],
  split: [["topLabel", "Top label"], ["top", "Top line (gets crossed out)"], ["bottomLabel", "Bottom label"], ["bottom", "Bottom line"]],
  number: [["lead", "Lead-in"], ["label", "Line under the number"]],
  bars: [["title", "Title"], ["accent", "Highlighted line"]],
  hook: [["text", "Hook words"]],
  change: [["title", "Label"]],
  cta: [["kicker", "Small label"], ["text", "Main line"], ["accent", "Highlighted line"], ["button", "Button"]],
  line: [["title", "Title"]],
  hearts: [["lead", "Lead-in"], ["caption", "Line under the hearts"]],
  outro: [["line", "Line under the name"]],
  polaroid: [["caption", "Handwritten caption"], ["text", "Line underneath"]],
  card: [["kicker", "Small label"], ["text", "Main line"], ["accent", "Highlighted line"]],
};

function scenesEditor(scenes) {
  return `<div><div class="lbl"><span>Scenes</span></div><div class="scenes">${scenes
    .map((sc, i) => {
      const fields = (SCENE_FIELDS[sc.type] || [])
        .map(([k, label]) => `<label class="sf"><span>${label}</span><input type="text" data-scene="${i}" data-sfield="${k}" value="${esc(sc[k] || "")}"></label>`)
        .join("");
      const items = sc.type === "list" ? (sc.items || []).map((it, j) => `<label class="sf"><span>Point ${j + 1}</span><input type="text" data-scene="${i}" data-sitem="${j}" value="${esc(it)}"></label>`).join("") : sc.type === "layout" ? (sc.elements || []).map((el, j) => (el.kind === "text" || el.kind === "button" ? `<label class="sf"><span>${el.kind === "button" ? "Button" : "Words"}</span><input type="text" data-scene="${i}" data-lel="${j}" value="${esc(el.text)}"></label>` : "")).join("") : "";
      const canClip = ["title", "quote", "photo", "list", "split", "card", "cta"].includes(sc.type);
      const clip = canClip
        ? `<label class="sf"><span>Moving footage</span><select data-scene="${i}" data-sfield="clip"><option value="">None</option>${(S.videos || [])
            .map((v) => `<option value="${v.file}" ${sc.clip === v.file ? "selected" : ""}>${esc(v.describes.split(".")[0])}</option>`)
            .join("")}</select></label>`
        : "";
      const canMark = ["title", "quote", "card"].includes(sc.type);
      const mark = canMark
        ? `<label class="sf"><span>Hand-drawn mark</span><select data-scene="${i}" data-sfield="mark">${[["underline", "Underline"], ["circle", "Circle"], ["highlight", "Highlighter"]]
            .map(([v, l]) => `<option value="${v}" ${(sc.mark || (sc.type === "quote" ? "circle" : sc.type === "card" ? "highlight" : "underline")) === v ? "selected" : ""}>${l}</option>`)
            .join("")}</select></label>`
        : "";
      const canLook = ["title", "quote", "photo"].includes(sc.type);
      const look = canLook
        ? `<label class="sf"><span>Text style</span><select data-scene="${i}" data-sfield="look">${[["editorial", "Classic"], ["bold", "Bold (heavy + italic)"], ["poster", "Poster (huge words)"], ["caption", "Instagram captions"], ["handwritten", "Handwritten"], ["sticker", "Paper stickers"], ["frame", "Elegant frame"]]
            .map(([v, l]) => `<option value="${v}" ${(sc.look || "editorial") === v ? "selected" : ""}>${l}</option>`)
            .join("")}</select></label>`
        : "";
      const canBg = !["photo", "polaroid", "hook", "change", "outro"].includes(sc.type);
      const bgOpts = [["dark", "Footage / photo"], ["navy", "Navy"]];
      if (["title", "quote", "number", "cta"].includes(sc.type)) bgOpts.push(["berry", "Berry pink"]);
      if (["title", "quote", "card", "cta"].includes(sc.type)) bgOpts.push(["cream", "Cream"], ["blush", "Blush"]);
      const bgSel = canBg
        ? `<label class="sf"><span>Background colour</span><select data-scene="${i}" data-sfield="bg">${bgOpts
            .map(([v, l]) => `<option value="${v}" ${(sc.bg || "dark") === v ? "selected" : ""}>${l}</option>`)
            .join("")}</select></label>`
        : "";
      const canPhoto = ["title", "quote", "photo", "number", "polaroid", "cta"].includes(sc.type);
      const photo = canPhoto
        ? `<label class="sf"><span>Background</span><select data-scene="${i}" data-sfield="photo">${["photo", "polaroid"].includes(sc.type) ? "" : '<option value="">Soft navy (no photo)</option>'}${S.photos
            .map((ph) => `<option value="${ph.file}" ${sc.photo === ph.file ? "selected" : ""}>${esc(ph.describes.split(".")[0])}</option>`)
            .join("")}</select></label>`
        : "";
      const data = ["bars", "line", "number", "hearts", "change"].includes(sc.type) ? `<div class="hint">Numbers come from your verified stats, so they can't be edited here.</div>` : "";
      return `<div class="scene"><div class="scene-head"><b>${i + 1}</b>${SCENE_NAME[sc.type] || sc.type}</div>${fields}${items}${look}${bgSel}${mark}${clip}${photo}${data}</div>`;
    })
    .join("")}</div></div>`;
}

function startEdit(p) {
  const props = structuredClone(p.props || {});
  modal.edit = {
    props,
    photos: [...(props.photos || (props.photo ? [props.photo] : []))],
    style: { tone: props.tone || "rose", pace: props.pace || "calm", look: props.look || "photo", sparkles: props.sparkles !== false, ...(props.scenes ? { design: props.design || "bold", withMusic: props.withMusic !== false && props.music !== "" } : {}) },
  };
}

function readEditor() {
  const e = modal.edit;
  const out = { ...e.props };
  $$("#modal [data-field]").forEach((el) => (out[el.dataset.field] = el.value));
  if (Array.isArray(out.items))
    out.items = out.items.map((it, i) => ({
      title: $(`#modal [data-item="${i}"][data-part="title"]`)?.value ?? it.title,
      body: $(`#modal [data-item="${i}"][data-part="body"]`)?.value ?? it.body,
    }));
  if (Array.isArray(out.scenes))
    out.scenes = out.scenes.map((sc, i) => {
      const next = { ...sc };
      $$(`#modal [data-scene="${i}"][data-sfield]`).forEach((el) => {
        const k = el.dataset.sfield;
        if (k === "photo" || k === "clip") {
          if (el.value) next[k] = el.value;
          else delete next[k];
        } else if (k === "bg") {
          if (el.value === "dark") delete next.bg;
          else next.bg = el.value;
        } else next[k] = el.value;
      });
      const items = $$(`#modal [data-scene="${i}"][data-sitem]`);
      if (items.length) next.items = items.map((el) => el.value.trim()).filter(Boolean);
      const lel = $$(`#modal [data-scene="${i}"][data-lel]`);
      if (lel.length) {
        next.elements = (next.elements || []).map((e) => ({ ...e }));
        lel.forEach((el) => {
          const e = next.elements[Number(el.dataset.lel)];
          if (e && el.value.trim()) e.text = el.value.trim();
        });
      }
      return next;
    });
  for (const key of ["about", "lookingFor"])
    if (key in out) out[key] = $$(`#modal [data-list="${key}"]`).map((el) => el.value.trim()).filter(Boolean);
  const tplId = S.posts.find((x) => x.id === modal.id)?.template;
  if (tplId !== "story-reel" && ("photos" in out || modal.edit.photos.length > 1 || S.posts.find((x) => x.id === modal.id)?.kind === "reel")) out.photos = [...e.photos];
  return { ...out, ...e.style };
}

/* ---------------- review ---------------- */

function reviewView() {
  return `<header class="page"><div><h1>Review</h1><p>Everything waiting for you, plus anything you skipped.</p></div></header>
  <div class="card">
    <div class="rev-head"><div class="tabs" id="rtabs">${[["all", "Waiting"], ["images", "Images"], ["reels", "Reels"], ["skipped", "Skipped"]].map(([k, l]) => `<button data-v="${k}" class="${reviewFilter === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div id="review-grid"></div>
  </div>`;
}

function reviewGrid() {
  let list = S.posts.filter((p) => (reviewFilter === "skipped" ? p.status === "rejected" : ["review", ...PENDING, "failed"].includes(p.status)));
  if (reviewFilter === "images") list = list.filter((p) => p.kind === "image");
  if (reviewFilter === "reels") list = list.filter((p) => p.kind === "reel");
  list.sort(byNewest);
  return list.length ? `<div class="grid">${list.map(postCard).join("")}</div>` : `<div class="empty">${reviewFilter === "skipped" ? "Nothing skipped." : "All caught up."}</div>`;
}

/* ---------------- approved ---------------- */

function approvedView() {
  return `<header class="page"><div><h1>Approved</h1><p>Ready to go out. Each one has its posting time and platforms.</p></div><button class="btn small ghost" data-go="calendar">Open calendar</button></header><div id="test-banner">${testBanner()}</div>
  <div class="card" id="approved-list"></div>`;
}

function approvedList() {
  const list = S.posts.filter((p) => p.status === "approved").sort((a, b) => ((a.schedule?.at || "9") < (b.schedule?.at || "9") ? -1 : 1));
  return list.length ? `<div class="grid">${list.map(postCard).join("")}</div>` : `<div class="empty">Nothing approved yet.</div>`;
}

/* ---------------- calendar ---------------- */

function weekStart(offset) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return d;
}
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function calendarView() {
  return `<header class="page"><div><h1>Calendar</h1><p>Approved posts drop into your next free posting time. Drag a post to another day to move it.</p></div></header><div id="test-banner">${testBanner()}</div>
  <div id="cal"></div>`;
}

function calendarBody() {
  const start = weekStart(weekOffset);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const approved = S.posts.filter((p) => p.status === "approved");
  const today = dayKey(new Date());
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
  const slotsFor = (d) => {
    const out = {};
    for (const [pl, list] of Object.entries(S.settings.slots || {}))
      for (const s of list || []) if (Number(s.day) === d.getDay()) (out[s.time] ||= []).push(pl);
    return out;
  };
  const col = (d) => {
    const key = dayKey(d);
    const posts = approved.filter((p) => p.schedule?.at?.startsWith(key)).sort((a, b) => (a.schedule.at < b.schedule.at ? -1 : 1));
    const usedTimes = new Set(posts.map((p) => p.schedule.at.slice(11)));
    const free = Object.entries(slotsFor(d)).filter(([t]) => !usedTimes.has(t)).sort();
    return `<div class="day ${key === today ? "today" : ""}" data-day="${key}">
      <h4>${DAYS[d.getDay()]} <span>${d.getDate()}</span></h4>
      <div class="slots">
        ${posts.map((p) => calPost(p, true)).join("")}
        ${free.map(([t, pls]) => `<div class="slot-empty"><span>${t}</span><span>${pls.map((pl) => PSHORT[pl]).join(" · ")}</span></div>`).join("")}
      </div>
    </div>`;
  };
  const unscheduled = approved.filter((p) => !p.schedule?.at);
  const label = `${start.getDate()} ${start.toLocaleString("en-GB", { month: "short" })} – ${end.getDate()} ${end.toLocaleString("en-GB", { month: "short" })}`;
  return `<div class="card">
      <div class="rev-head"><div class="cal-head"><h2>${label}</h2>
        <button class="btn small ghost" data-week="-1">‹</button><button class="btn small ghost" data-week="0">This week</button><button class="btn small ghost" data-week="1">›</button></div>
        <div class="hint">Dashed boxes are free posting times.</div></div>
      <div class="week">${days.map(col).join("")}</div>
    </div>
    ${unscheduled.length ? `<div class="card"><h2>Approved, not scheduled</h2><div class="sub">Drag onto a day, or open one and pick a time.</div><div class="unsched">${unscheduled.map((p) => calPost(p, false)).join("")}</div></div>` : ""}
    <div class="card"><h2>Posting times</h2><div class="sub">When each platform normally posts. New approvals fill these in order.</div>${slotEditor()}</div>`;
}

function calPost(p, timed) {
  return `<div class="cpost" draggable="true" data-drag="${p.id}" data-act="open" data-id="${p.id}">
    <img src="${media(p.media?.thumb)}" alt="">
    <div class="meta"><b>${timed ? p.schedule.at.slice(11) : esc(TEMPLATE_LABEL[p.template] || "")}${p.posting?.state === "published" ? ' <span class="posted-tick" title="Posted">✓</span>' : ""}${["error", "failed", "partial"].includes(p.posting?.state) ? ' <span class="posted-warn" title="Not posted, open to see why">!</span>' : ""}</b><span class="plats">${p.platforms.map((pl) => `<span class="plat ${pl}">${PSHORT[pl]}</span>`).join("")}</span></div>
  </div>`;
}

function slotEditor() {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return `<div class="slot-table">
    <div></div>${order.map((d) => `<div class="h">${DAYS[d]}</div>`).join("")}
    ${Object.keys(PLATFORMS)
      .map(
        (pl) => `<div><span class="plat ${pl}">${PSHORT[pl]}</span> ${PLATFORMS[pl]}</div>
      ${order
        .map((d) => {
          const times = (S.settings.slots[pl] || []).filter((s) => Number(s.day) === d);
          return `<div class="slot-cell">${times.map((s, i) => `<input type="time" value="${s.time}" data-slot="${pl}|${d}|${s.time}">`).join("")}<button class="add" data-addslot="${pl}|${d}">+</button></div>`;
        })
        .join("")}`,
      )
      .join("")}
  </div><div class="hint" style="margin-top:10px">Clear a time to remove it.</div>`;
}

/* ---------------- Voice of Anna ---------------- */

const KIND = {
  like: { icon: "♡", title: "What you love", empty: "Nothing yet." },
  avoid: { icon: "✕", title: "Please avoid", empty: "Nothing yet." },
  story: { icon: "✎", title: "Your stories", empty: "Tell me about a match, a client moment or something you saw this week." },
  opinion: { icon: "❝", title: "What you believe", empty: "What do you think about dating apps, first dates, love after 40…?" },
  idea: { icon: "✦", title: "Post ideas", empty: "Anything you'd like a post about." },
  rule: { icon: "◆", title: "Firm rules", empty: "Only things that must always (or never) happen." },
};

function talkBox(scope) {
  return `<div class="talk talk-${scope}">
      <button class="mic" data-mic="talk-${scope}" title="Talk to me"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/></svg></button>
      <div class="talk-body">
        <textarea id="talk-${scope}" placeholder="Press the microphone and talk, or type here…"></textarea>
        <div class="talk-acts"><span class="hint talk-status" id="status-${scope}">${scope === "page" ? "Talk as long as you like. Press the mic again when you're done." : ""}</span><button class="btn small" data-send="${scope}">Send</button></div>
      </div>
    </div>
    <div class="talk-reply" id="reply-${scope}" hidden></div>`;
}

function voiceView() {
  return `<header class="page"><div><h1>Voice of <i>Anna</i></h1><p>Talk to me like you would to an assistant. I'll remember what matters and use it in every post.</p></div></header>
  <div class="row">
    <div class="card talk-card">
      <h2>Talk to me</h2>
      <div class="sub">Tell me what you liked or didn't, a story from your week, an opinion, or something you'd love a post about.</div>
      ${talkBox("page")}
    </div>
    <div class="card prompts">
      <h2>Not sure what to say?</h2>
      <div class="sub">A few ideas to get you started.</div>
      <ul class="prompt-list">
        <li>What did you love about this week's posts?</li>
        <li>Was there anything you didn't like?</li>
        <li>A client moment that made you smile (no names)</li>
        <li>What do people get wrong about dating?</li>
        <li>What's coming up: events, seasons, news?</li>
      </ul>
    </div>
  </div>
  <div id="voice-tidy"></div>
  <div id="voice-notes"></div>
  <div class="card"><h2>Recent conversations</h2><div class="sub">What you said, and what I took from it.</div><div id="voice-log"></div></div>`;
}

function voiceTidy() {
  const v = S.voice || {};
  const t = v.tidy;
  const when = t?.at ? new Date(t.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
  const info = t?.at
    ? t.undone
      ? `Last tidy-up (${when}) was undone.`
      : `Tidied on ${when}: ${t.count?.before} notes became ${t.count?.after}. ${esc(t.summary || "")}`
    : `I tidy your notes once a week when there are more than 40, merging repeats and keeping the newest when you've changed your mind.`;
  return `<div class="tidy-bar"><span class="hint">${info}</span>
    ${t?.at && !t.undone && t.before !== undefined ? `<button class="btn small ghost" data-tidy="undo">Undo tidy-up</button>` : ""}
    <button class="btn small ghost" data-tidy="run" ${(v.notes || []).length < 6 ? "disabled" : ""}>Tidy my notes now</button></div>`;
}

function voiceNotes() {
  const groups = ["like", "avoid", "story", "opinion", "idea", "rule"];
  return `<div class="vgrid">${groups
    .map((k) => {
      const list = S.voice.notes.filter((n) => n.kind === k).slice().reverse();
      return `<div class="card vcard ${k}">
        <div class="vc-head"><span class="vk">${KIND[k].icon}</span><h3>${KIND[k].title}</h3><span class="vc-count">${list.length || ""}</span></div>
        <div class="vlist">${
          list.length
            ? list.map((n) => `<div class="vitem"><span>${esc(n.text)}</span><button class="mini-x" title="Forget this" data-delnote="${n.id}">×</button></div>`).join("")
            : `<div class="hint">${KIND[k].empty}</div>`
        }</div>
        <div class="vadd"><input type="text" placeholder="Add one…" data-addnote-input="${k}"><button data-addnote="${k}" title="Add">+</button></div>
      </div>`;
    })
    .join("")}</div>`;
}

function voiceLog() {
  const log = [...S.voice.log].reverse().slice(0, 6);
  return log.length
    ? log
        .map(
          (l) => `<div class="convo"><div class="when-sm">${new Date(l.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
            <div class="bubble you">${esc(l.said)}</div><div class="bubble me">${esc(l.reply)}</div></div>`,
        )
        .join("")
    : `<div class="hint">Nothing yet. Press the microphone above and say hello.</div>`;
}

/* ---------------- talking (browser speech-to-text) ---------------- */

let rec = null;
function toggleMic(targetId, btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("Talking needs Chrome or Edge. You can type instead.");
  if (rec) return rec.stop();
  const ta = document.getElementById(targetId);
  if (!ta) return;
  const base = ta.value.trim() ? ta.value.trim() + " " : "";
  let finalText = "";
  rec = new SR();
  rec.lang = "en-GB";
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript.trim() + " ";
      else interim += r[0].transcript;
    }
    ta.value = base + finalText + interim;
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Please allow the microphone for this page, then try again.");
    else if (!["no-speech", "aborted"].includes(e.error)) toast("Voice stopped (" + e.error + "). You can type instead.");
  };
  rec.onend = () => {
    rec = null;
    $$("[data-mic]").forEach((b) => b.classList.remove("rec"));
    ta.value = (base + finalText).trim() || ta.value;
  };
  rec.start();
  btn.classList.add("rec");
}

async function sendTalk(scope) {
  if (rec) rec.stop();
  const ta = $("#talk-" + scope);
  const text = ta.value.trim();
  if (!text) return toast("Say or type something first.");
  const btn = $(`[data-send="${scope}"]`);
  const status = $("#status-" + scope);
  btn.disabled = true;
  btn.textContent = "Thinking…";
  try {
    const r = await call("POST", "/api/talk", { text });
    S.voice = r.voice;
    ta.value = "";
    if (r.style) S.style = r.style;
    lastTalk[scope] = { reply: r.reply, entry: r.entry, added: r.added };
    paintTalkReply(scope);
    if (status) status.textContent = "";
    updateView();
  } catch (e) {
    toast(e.message);
  }
  btn.disabled = false;
  btn.textContent = "Send";
}

/* ---------------- posting status ---------------- */

const STATE_TEXT = {
  scheduled: "Scheduled",
  draft: "Saved as a draft in Zernio",
  pending_approval: "Waiting in Zernio",
  publishing: "Posting now…",
  published: "Posted",
  partial: "Partly posted",
  failed: "Not posted",
  cancelled: "Cancelled in Zernio",
  error: "Not sent",
};

/** Where an approved post is: being sent, scheduled in Zernio, posted (with links), or not posted (with the reason). */
function postingBadge(p, full = false) {
  const g = p.posting;
  if (!p.schedule?.at) return `<div class="pstat muted">Pick a posting time to send it.</div>`;
  const passed = new Date(p.schedule.at) < new Date(Date.now() - 5 * 60 * 1000);
  if (!g && passed) return `<div class="pstat muted">This time has passed. Pick a new time to send it.</div>`;
  if (!g) return `<div class="pstat muted">Not sent yet. <span class="link" data-act="send" data-id="${p.id}">Send now</span></div>`;
  if (g.syncing) return `<div class="pstat"><span class="spin-sm"></span>Sending to Zernio…</div>`;
  const test = g.mode === "test";
  const bad = ["error", "failed", "partial"].includes(g.state);
  const good = g.state === "published";
  const head = `${good ? "✓ " : bad ? "⚠ " : g.state === "scheduled" ? "✓ " : ""}${STATE_TEXT[g.state] || g.state}${g.state === "scheduled" ? (test ? " (test mode, not really sent)" : " in Zernio") : ""}${good && test ? " (test mode)" : ""}`;
  const links = (g.platforms || [])
    .filter((x) => x.url)
    .map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${PLATFORMS[x.platform] || x.platform} ↗</a>`)
    .join("");
  const errs = (g.platforms || []).filter((x) => x.error).map((x) => `${PLATFORMS[x.platform] || x.platform}: ${esc(x.error)}`);
  const why = g.error && !errs.length ? esc(g.error) : errs.join("<br>");
  const missing = (g.missing || []).length ? `<div class="pstat-sub">No ${g.missing.map((m) => PLATFORMS[m]).join(", ")} account connected, so not sent there.</div>` : "";
  return `<div class="pstat ${good ? "pstat-ok" : bad ? "pstat-bad" : ""}">${head}
    ${links ? `<span class="plinks">${links}</span>` : ""}
    ${why && (bad || full) ? `<div class="pstat-sub">${why}</div>` : ""}${missing}
    ${bad && !passed ? `<span class="link" data-act="send" data-id="${p.id}">Try again</span>` : bad ? `<div class="pstat-sub">Pick a new time to try again.</div>` : ""}</div>`;
}

function testBanner() {
  return S.posting?.mode === "test"
    ? `<div class="warn test-warn">Test mode: approved posts aren't really posted yet. <span class="link" data-go="settings">Connect Zernio in Settings</span></div>`
    : S.posting?.mode === "draft"
      ? `<div class="warn test-warn">Draft mode: approved posts are saved as drafts in Zernio, nothing is published. <span class="link" data-go="settings">Settings</span></div>`
      : "";
}

/* ---------------- health ---------------- */

let healthHidden = "";
function paintHealth() {
  const box = $("#health");
  const list = (S.health || []).filter((h) => h.level !== "info");
  if (!list.length || JSON.stringify(S.health || []) === healthHidden) return (box.hidden = true);
  box.innerHTML = `<button class="mini-x" data-health-x title="Hide">×</button>${list
    .map((h) => `<div class="hitem ${h.level}"><b>${h.level === "error" ? "⚠ " : ""}${esc(h.text)}</b><span>${esc(h.fix)}</span></div>`)
    .join("")}`;
  box.hidden = false;
}

/* ---------------- guide ---------------- */

function guideView() {
  return `<iframe class="guide-frame" src="guide.html" title="Your guide"></iframe>`;
}

/* ---------------- help & changes ---------------- */

const CHANGE_STEP = {
  queued: "Waiting its turn…",
  snapshot: "Saving a copy of the studio first…",
  working: "Claude is working on it. This usually takes 2 to 10 minutes; you can carry on meanwhile.",
  testing: "Checking everything still works…",
};
const CHANGE_DONE = {
  applied: ["Done", "ok"],
  "no-change": ["Nothing changed", "info"],
  "rolled-back": ["Put back as it was", "warn"],
  failed: ["Didn't work", "warn"],
  undone: ["Undone", "info"],
};

function helpView() {
  const examples = [
    "The calendar won't let me move a post to Sunday",
    "Add a button to make a copy of a post",
    "Make the captions a bit shorter by default",
    "The Create button does nothing when I press it",
  ];
  return `<header class="page"><div><h1>Help &amp; <i>changes</i></h1><p>Tell me if something's broken or you'd like something changed. Claude will fix it on this computer.</p></div></header>
  <div class="row st-cols">
    <div class="card">
      <h2>What would you like?</h2><div class="sub">Type it, or press the microphone and just say it.</div>
      <div class="fb-say"><textarea id="help-text" rows="4" placeholder="e.g. When I approve a reel, the time on the calendar is wrong…"></textarea>
        <button class="mic small" data-mic="help-text" title="Say it"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/></svg></button></div>
      <div class="ev-chips" style="margin:10px 0 14px"><span>For example:</span>${examples.map((x) => `<button class="chip" data-helpex="${esc(x)}">${esc(x)}</button>`).join("")}</div>
      <button class="btn" data-help="send">Send to Claude</button>
    </div>
    <div class="card">
      <h2>How it stays safe</h2>
      <ol class="steps">
        <li><b>A copy is saved first,</b> so nothing can be lost.</li>
        <li><b>Your Claude makes the change</b> to the studio only, never your posts, notes or photos.</li>
        <li><b>The studio checks itself:</b> it starts up and makes sample posts and reels.</li>
        <li><b>If anything fails, it's put back</b> exactly as it was. If it works, the studio restarts with the change.</li>
        <li>You can always <b>undo</b> the last change below.</li>
      </ol>
      <div class="hint">It uses your Claude plan. Small fixes work best; for big new features, ask your developer.</div>
    </div>
  </div>
  <div class="card"><h2>Your requests</h2><div id="help-history"></div></div>`;
}

function helpHistory() {
  const list = [...(S.changes || [])].reverse();
  if (!list.length) return `<div class="hint">Nothing yet.</div>`;
  const latestApplied = list.find((c) => c.status === "applied")?.id;
  return list
    .map((c) => {
      const busy = CHANGE_STEP[c.status];
      const [label, cls] = CHANGE_DONE[c.status] || [c.status, "info"];
      const when = new Date(c.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      return `<div class="chg">
        <div class="chg-head"><span class="when-sm">${when}</span>${busy ? `<span class="chg-state busy"><span class="spin-sm"></span>${busy}</span>` : `<span class="chg-state ${cls}">${label}</span>`}</div>
        <div class="said">“${esc(c.request)}”</div>
        ${c.summary ? `<div class="chg-sum">${esc(c.summary)}</div>` : ""}
        ${c.status === "applied" && c.id === latestApplied ? `<button class="btn small ghost" data-help="undo" data-id="${c.id}">Undo this change</button>` : ""}
      </div>`;
    })
    .join("");
}

/* ---------------- carousels ---------------- */

function carouselViewer(p) {
  const files = p.media.files;
  const i = Math.min(modal.slide || 0, files.length - 1);
  return `<div class="car">
    <img src="${media(files[i])}" alt="">
    <button class="car-nav prev" data-m="slide-prev" title="Previous slide">‹</button>
    <button class="car-nav next" data-m="slide-next" title="Next slide">›</button>
    <div class="car-dots">${files.map((_, j) => `<span class="${j === i ? "on" : ""}"></span>`).join("")}</div>
  </div>`;
}

/* ---------------- my business ---------------- */

let biz = null; // the form while she edits it
let bizDirty = false;

function businessView() {
  biz = structuredClone(S.business || {});
  bizDirty = false;
  return `<header class="page"><div><h1>My <i>business</i></h1><p>The facts every post can use. Keep them up to date and I'll never make anything up.</p></div>
    <button class="btn small" data-biz="save">Save</button></header>
  <div id="biz-body"></div>`;
}

function upcomingEventChips() {
  const today = new Date().toISOString().slice(0, 10);
  const ev = (S.business?.events || []).filter((e) => !e.date || e.date >= today);
  return ev.length ? `<div class="ev-chips"><span>Your events:</span>${ev.map((e) => `<button class="chip" data-evpick="${e.id}">${esc(e.title)}${e.date ? ` · ${new Date(e.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}</button>`).join("")}</div>` : "";
}

function businessBody() {
  const b = biz || S.business || {};
  const ta = (k, ph, rows = 4) => `<textarea data-bizf="${k}" rows="${rows}" placeholder="${ph}">${esc(b[k] || "")}</textarea>`;
  const events = (b.events || [])
    .map(
      (e, i) => `<div class="biz-item"><div class="biz-row"><input type="text" class="field" data-bizev="${i}" data-part="title" value="${esc(e.title)}" placeholder="Event name"><input type="date" class="field" data-bizev="${i}" data-part="date" value="${esc(e.date)}"><button class="mini-x" data-biz="rm-ev" data-i="${i}" title="Remove">×</button></div>
        <textarea data-bizev="${i}" data-part="details" rows="2" placeholder="Time, place, price, how to book…">${esc(e.details)}</textarea></div>`,
    )
    .join("");
  const tests = (b.testimonials || [])
    .map(
      (t, i) => `<div class="biz-item"><textarea data-bizt="${i}" data-part="quote" rows="3" placeholder="Their exact words">${esc(t.quote)}</textarea>
        <div class="biz-row"><input type="text" class="field" data-bizt="${i}" data-part="who" value="${esc(t.who)}" placeholder="Who, e.g. S., 41, Islington (no full names)"><span class="hint">${t.used ? `Used ${t.used}×` : "Not used yet"}</span><button class="mini-x" data-biz="rm-t" data-i="${i}" title="Remove">×</button></div></div>`,
    )
    .join("");
  return `<div class="row st-cols">
    <div class="card biz">
      <h2>About Sparked Connection</h2><div class="sub">In your words: who you help and how.</div>
      ${ta("about", "e.g. Personal matchmaking for professionals in London, 30-55. I meet every client in person…", 4)}
      <div class="lbl" style="margin-top:14px"><span>Services and prices</span></div>
      ${ta("services", "e.g. Membership: £2,000 for 12 months, includes… Leave prices out if you don't want them in posts.", 4)}
      <div class="lbl" style="margin-top:14px"><span>Website</span></div><input type="text" class="field" data-bizf="website" value="${esc(b.website || "")}" placeholder="sparkedconnection.co.uk">
      <div class="lbl" style="margin-top:14px"><span>Where people book or apply</span></div><input type="text" class="field" data-bizf="booking" value="${esc(b.booking || "")}" placeholder="e.g. sparkedconnection.co.uk/apply">
      <div class="lbl" style="margin-top:14px"><span>Partnerships and news</span></div>
      ${ta("news", "e.g. Now partnered with Professionals UK (60,000 members). Featured in…", 3)}
    </div>
    <div class="card biz">
      <h2>Upcoming events</h2><div class="sub">They can be mentioned in posts, and you can turn one into a flyer on the Create page.</div>
      ${events || `<div class="hint">No events yet.</div>`}
      <button class="btn small ghost" data-biz="add-ev" style="margin-top:10px">+ Add an event</button>
      <h2 style="margin-top:28px">Clients' kind words</h2><div class="sub">Real testimonials, with their permission. I quote them exactly and never invent one.</div>
      ${tests || `<div class="hint">None yet.</div>`}
      <button class="btn small ghost" data-biz="add-t" style="margin-top:10px">+ Add kind words</button>
    </div>
  </div>
  <div class="biz-save"><button class="btn" data-biz="save">Save</button><span class="hint" id="biz-state">${bizDirty ? "Unsaved changes" : ""}</span></div>`;
}

function readBusiness() {
  if (!biz) return;
  $$("[data-bizf]").forEach((el) => (biz[el.dataset.bizf] = el.value));
  $$("[data-bizev]").forEach((el) => (biz.events[el.dataset.bizev][el.dataset.part] = el.value));
  $$("[data-bizt]").forEach((el) => (biz.testimonials[el.dataset.bizt][el.dataset.part] = el.value));
}

async function onBusiness(t) {
  readBusiness();
  const a = t.dataset.biz;
  biz.events ||= [];
  biz.testimonials ||= [];
  if (a === "add-ev") biz.events.push({ title: "", date: "", details: "" });
  if (a === "rm-ev") biz.events.splice(Number(t.dataset.i), 1);
  if (a === "add-t") biz.testimonials.push({ quote: "", who: "" });
  if (a === "rm-t") biz.testimonials.splice(Number(t.dataset.i), 1);
  if (a === "save") {
    try {
      S.business = (await call("PUT", "/api/business", biz)).business;
      biz = structuredClone(S.business);
      bizDirty = false;
      toast("Saved. New posts will use this.");
    } catch (err) {
      return toast(err.message);
    }
  } else bizDirty = true;
  $("#biz-body").innerHTML = businessBody();
}

/* ---------------- my media ---------------- */

let uploading = 0;
let mediaUse = "post"; // "post" = used in her posts, "inspiration" = examples she likes

function mediaView() {
  return `<header class="page"><div><h1>My <i>media</i></h1><p>Your own photos and videos. I look at each one, describe it, and use it in posts where it fits.</p></div></header>
  <div id="media-body"></div>`;
}

function mediaBody() {
  const all = S.mine || [];
  const STATUS = { processing: "Preparing the video…", describing: "Looking at it…", failed: "Didn't work" };
  const card = (m) => {
      const img = m.kind === "photo" ? `/photos/${encodeURIComponent(m.file)}` : m.poster && m.status !== "processing" ? `/videos/${encodeURIComponent(m.poster)}` : "";
      const busy = m.status !== "ready";
      return `<div class="mcard ${busy ? "busy" : ""}">
        <div class="mthumb">${img ? `<img src="${img}" alt="" loading="lazy">` : ""}${m.kind === "video" ? `<span class="mbadge">▶ Video${m.seconds ? ` · ${m.seconds}s` : ""}</span>` : ""}${m.faces ? `<span class="mbadge face" title="A face is visible. It won't be used for client posts.">Face</span>` : ""}
          ${busy ? `<div class="mstatus">${m.status === "failed" ? "⚠ " : '<span class="spin-sm"></span>'}${STATUS[m.status] || m.status}</div>` : ""}
          <button class="mini-x mdel" data-mine-del="${m.id}" title="Remove">×</button></div>
        ${m.use === "inspiration" && m.status === "ready" ? `<div class="insp-title">✦ ${esc(m.title || "Inspiration")}</div>` : ""}
        ${m.status === "ready" ? `<textarea data-mine-desc="${m.id}" rows="${m.use === "inspiration" ? 5 : 3}" title="${m.use === "inspiration" ? "What I took from it. Edit it to steer me." : "What it shows. Edit this if I got it wrong."}">${esc(m.describes)}</textarea>` : m.note ? `<div class="hint">${esc(m.note)}</div>` : ""}
        ${m.use === "inspiration" && m.borrow?.length ? `<ul class="borrow">${m.borrow.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
        ${m.note && m.status === "ready" ? `<div class="hint">${esc(m.note)}</div>` : ""}
      </div>`;
  };
  const mineList = all.filter((m) => m.use !== "inspiration");
  const insp = all.filter((m) => m.use === "inspiration");
  const list = mediaUse === "inspiration" ? insp : mineList;
  const cards = list.map(card).join("");
  return `<div class="card">
      <div class="seg mini-seg media-use">${[["post", "My photos & videos (used in posts)"], ["inspiration", "Inspiration (designs I like)"]].map(([v, l]) => `<button data-muse="${v}" class="${mediaUse === v ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="hint" style="margin:8px 0 12px">${mediaUse === "inspiration" ? "Screenshots or short videos of posts and reels you love. I study the style (layout, type, motion, feel) and use it for your Free reels, in your own colours. I never copy their words or logos." : "Photos from your phone, events, venues, you at work. They're used in your posts."}</div>
      <label class="drop" id="drop">
        <input type="file" id="mine-files" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,.mov" multiple hidden>
        <b>Drop photos or videos here</b><span>or click to choose them. Photos from your phone, events, venues, you at work. Videos: up to 15 seconds from the start are used, without their sound.</span>
      </label>
      <div class="hint" style="margin-top:10px">Only add photos you're happy to post publicly, and never clients without their permission. Photos with a face are never used for client posts.</div>
    </div>
    ${list.length ? `<div class="mgrid">${cards}</div>` : `<div class="empty">${mediaUse === "inspiration" ? "No inspiration yet. Add screenshots or short videos of posts you love, and Free reels will follow their style." : "Nothing here yet. Your own photos make posts feel personal; add a few from your phone."}</div>`}`;
}

/** Photos: turned upright and resized in the browser, then sent as JPEG. Videos: sent as they are. */
async function uploadMine(files) {
  for (const f of files) {
    const isVideo = f.type.startsWith("video/") || /\.mov$/i.test(f.name);
    const use = mediaUse;
    if (!isVideo && !/^image\/(jpeg|png|webp)$/.test(f.type)) {
      toast(`${f.name}: please use JPG, PNG or WebP photos (on iPhone, "Most Compatible" in Camera settings).`);
      continue;
    }
    uploading++;
    toast(`Uploading ${f.name}…`);
    try {
      let body = f;
      const headers = { "x-kind": isVideo ? "video" : "photo", "x-name": encodeURIComponent(f.name), ...(use === "inspiration" ? { "x-use": "inspiration" } : {}) };
      if (!isVideo) {
        const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
        const scale = Math.min(1, 2160 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas");
        c.width = Math.round(bmp.width * scale);
        c.height = Math.round(bmp.height * scale);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        body = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
        headers["x-width"] = c.width;
        headers["x-height"] = c.height;
      }
      const r = await fetch("/api/mine", { method: "POST", headers, body });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Upload failed");
      S.mine = [data.item, ...(S.mine || [])];
      updateView();
    } catch (err) {
      toast(`${f.name}: ${err.message}`);
    }
    uploading--;
  }
  refresh();
}

document.addEventListener("dragover", (e) => {
  const d = e.target.closest?.("#drop");
  if (d) {
    e.preventDefault();
    d.classList.add("over");
  }
});
document.addEventListener("dragleave", (e) => e.target.closest?.("#drop")?.classList.remove("over"));
document.addEventListener("drop", (e) => {
  const d = e.target.closest?.("#drop");
  if (!d) return;
  e.preventDefault();
  d.classList.remove("over");
  uploadMine([...(e.dataTransfer?.files || [])]);
});

/* ---------------- settings: auto-posting ---------------- */

const MODE_TEXT = {
  test: ["Test", "Nothing is sent anywhere. Approved posts are marked as scheduled, then as posted when their time comes, so you can try everything."],
  draft: ["Drafts", "Posts go to Zernio as drafts. Nothing is published. Use this for the first real check."],
  live: ["Live", "Approved posts are scheduled in Zernio and go out at their calendar time, even when this computer is off."],
};

function settingsView() {
  return `<header class="page"><div><h1><i>Settings</i></h1><p>Connect your social accounts so approved posts go out by themselves.</p></div></header>
  <div id="settings-body"></div>`;
}

function settingsBody() {
  const g = S.posting || {};
  const seg = `<div class="seg">${Object.entries(MODE_TEXT).map(([k, [l]]) => `<button data-pmode="${k}" class="${g.mode === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const rows = Object.entries(PLATFORMS)
    .map(([p, name]) => {
      const mine = (g.accountList || []).filter((a) => a.platform === p);
      const sel = g.accounts?.[p];
      const control = mine.length
        ? mine.length > 1
          ? `<select data-pacct="${p}">${mine.map((a) => `<option value="${a.id}" ${a.id === sel ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>`
          : `<b>${esc(mine[0].name)}</b>`
        : `<span class="hint">Not connected in Zernio</span>`;
      return `<div class="acct-row"><span class="plat ${p}">${PSHORT[p]}</span><span class="acct-name">${name}</span>${control}<span class="acct-ok">${mine.length ? "✓" : ""}</span></div>`;
    })
    .join("");
  return `<div class="row st-cols">
    <div class="card">
      <h2>Auto-posting</h2><div class="sub">Through Zernio, which posts to Instagram, Facebook, LinkedIn and TikTok for you.</div>
      <div class="lbl"><span>Mode</span></div>${seg}
      <div class="hint" style="margin:10px 0 18px">${MODE_TEXT[g.mode]?.[1] || ""}</div>
      <div class="lbl"><span>Zernio API key</span></div>
      ${g.hasKey
        ? `<div class="keyrow"><span>Saved (ends in <b>…${esc(g.keyEnd)}</b>)</span><button class="btn small ghost" data-pkey-remove>Remove</button></div>`
        : `<div class="keyrow"><input type="password" id="pkey" class="field" placeholder="sk_…" autocomplete="off"><button class="btn small" data-pkey-save>Save</button></div>`}
      <div class="lbl" style="margin-top:20px"><span>Your accounts</span><span class="link" data-pcheck style="text-transform:none;letter-spacing:0">${g.hasKey ? "Check connection" : ""}</span></div>
      <div class="accts">${rows}</div>
      <div class="hint" style="margin-top:8px">${g.checkedAt ? `Last checked ${new Date(g.checkedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. ` : ""}Posting times follow this computer's time zone (${esc(g.timezone || "")}).</div>
    </div>
    <div class="card">
      <h2>Setting up Zernio</h2><div class="sub">Once, about 10 minutes.</div>
      <ol class="steps">
        <li>Create a free account at <b>zernio.com</b> (free for up to 2 social accounts, then a few pounds a month each).</li>
        <li>Connect your accounts there. Instagram must be a <b>Business or Creator</b> account. Choose <b>"Continue with Facebook"</b> for Instagram, so licensed Instagram music can be added later.</li>
        <li>In Zernio, go to <b>Settings → API keys</b>, create a key and paste it here.</li>
        <li>Press <b>Check connection</b>. Each account should show a ✓.</li>
        <li>Switch to <b>Drafts</b>, approve one post, and check it appears in Zernio. Then switch to <b>Live</b>.</li>
      </ol>
      <div class="hint">TikTok: approving a post here counts as your preview and consent to publish it, which TikTok requires.</div>
    </div>
  </div>`;
}

/* ---------------- learning: "Got it" chips ---------------- */

const lastTalk = {};

/** What the studio took from her words: setting changes (undo) and notes (forget). */
function gotChips(entry, added = []) {
  const e = (entry && S.style.history.find((h) => h.id === entry.id)) || entry;
  const ch = (e?.changes || []).map((c, i) =>
    e.undone?.includes(i)
      ? `<span class="got undone" title="Undone">${esc(c.label)}</span>`
      : `<span class="got">${esc(c.label)}<button data-undo="${e.id}|${i}" title="Undo this">×</button></span>`,
  );
  const nt = (added || [])
    .filter((n) => S.voice.notes.some((x) => x.id === n.id))
    .map((n) => `<span class="got note">${KIND[n.kind]?.icon || "♡"} ${esc(n.text)}<button data-forget-note="${n.id}" title="Forget this">×</button></span>`);
  return ch.length || nt.length ? `<div class="gots"><span class="got-lbl">Got it:</span>${[...ch, ...nt].join("")}</div>` : "";
}

function paintTalkReply(scope) {
  const box = $("#reply-" + scope);
  const r = lastTalk[scope];
  if (!box || !r) return;
  box.innerHTML = `<div class="bubble me">${esc(r.reply)}</div>${gotChips(r.entry, r.added)}`;
  box.hidden = false;
}

function repaintLearning() {
  if (modal) paintModal(true);
  Object.keys(lastTalk).forEach(paintTalkReply);
  updateView();
}

/* ---------------- Instagram music ---------------- */

const fmtDur = (ms) => (ms ? `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}` : "");
const cover = (t) => (t.cover ? `<img class="igm-cover" src="${esc(t.cover)}" alt="">` : `<span class="igm-cover none">♪</span>`);
const playBtn = (url) => (url ? `<button class="mplay ${previewFile === url ? "on" : ""}" data-play="${esc(url)}" title="Listen">${previewFile === url ? "❚❚" : "▶"}</button>` : "");

function igMusicInner(p) {
  const ig = modal.ig;
  const m = p.igMusic;
  const sample = m && String(m.id).startsWith("sample-");
  const chosen = m
    ? `<div class="igm-row chosen">${cover(m)}<div class="igm-t"><b>${esc(m.title)}</b><span>${esc(m.artist)}${sample ? " (test mode: won't be sent)" : ""}</span></div>${playBtn(m.preview)}<button class="mini-x" data-igm="remove" title="Remove this track">×</button></div>`
    : "";
  const body = !ig.open
    ? ""
    : `<div class="igm-panel">
      ${ig.sample ? `<div class="hint igm-note">Test mode: these are sample tracks. Connect Zernio in Settings to search Instagram's real music.</div>` : ""}
      <div class="igm-search"><input id="igm-q" class="field" placeholder="Search, e.g. romantic piano" value="${esc(ig.q)}"><button class="btn small" data-igm="search">Search</button><button class="btn small ghost" data-igm="trending" title="What's popular on Instagram right now">Trending</button></div>
      ${ig.queries.length ? `<div class="igm-chips"><span>Suits this reel:</span>${ig.queries.map((q) => `<button class="chip ${ig.q === q ? "on" : ""}" data-igq="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : ""}
      ${ig.error ? `<div class="err">${esc(ig.error)}</div>` : ""}
      ${
        ig.loading
          ? `<div class="igm-loading"><span class="spin-sm"></span>${ig.queries.length ? "Searching…" : "Finding music that suits this reel…"}</div>`
          : ig.tracks.length
            ? `<div class="igm-list">${ig.tracks
                .map(
                  (t, i) => `<div class="igm-row">${cover(t)}<div class="igm-t"><b>${esc(t.title)}</b><span>${esc(t.artist)}${t.durationMs ? ` · ${fmtDur(t.durationMs)}` : ""}</span></div>${playBtn(t.preview)}<button class="btn small" data-igm-use="${i}">${m?.id === t.id ? "✓ Chosen" : "Use"}</button></div>`,
                )
                .join("")}</div>`
            : `<div class="hint">No tracks found. Try another search.</div>`
      }
      <div class="igm-foot"><span class="link" data-igm="close">Done</span></div>
    </div>`;
  return `<div class="igm">
    <div class="igm-head"><div><b>🎵 Instagram music</b><span>${m ? "Instagram adds this licensed track when it posts. On Instagram it replaces the studio music; other platforms keep theirs." : "Licensed music from Instagram's own library, so the reel keeps its full reach."}</span></div>
      ${ig.open ? "" : `<button class="btn small ghost" data-igm="open">${m ? "Change" : "Choose"}</button>`}</div>
    ${chosen}${body}
  </div>`;
}

function paintIgm() {
  const box = $("#igm-box");
  const p = S.posts.find((x) => x.id === modal?.id);
  if (box && p) box.innerHTML = igMusicInner(p);
}

async function igSearch(q) {
  const ig = modal.ig;
  ig.q = q;
  ig.loading = true;
  ig.error = null;
  paintIgm();
  try {
    const r = await call("GET", `/api/igmusic?q=${encodeURIComponent(q)}`);
    Object.assign(ig, { tracks: r.tracks || [], sample: r.sample });
  } catch (err) {
    ig.error = err.message;
    ig.tracks = [];
  }
  ig.loading = false;
  paintIgm();
}

async function onIgMusic(t) {
  if (!modal) return;
  const pid = modal.id;
  const ig = modal.ig;
  const act = t.dataset.igm;
  if (t.dataset.igq) return igSearch(t.dataset.igq);
  if (act === "open") {
    ig.open = true;
    if (ig.queries.length || ig.loading) return paintIgm();
    ig.loading = true;
    paintIgm();
    try {
      const r = await call("POST", `/api/posts/${pid}/igmusic/suggest`);
      Object.assign(ig, { queries: r.queries || [], tracks: r.tracks || [], sample: r.sample, q: (r.queries || [])[0] || "" });
    } catch (err) {
      ig.error = err.message;
    }
    ig.loading = false;
    return paintIgm();
  }
  if (act === "search") return igSearch(($("#igm-q")?.value || "").trim());
  if (act === "trending") return igSearch("");
  if (act === "close") {
    ig.open = false;
    return paintIgm();
  }
  const save = async (track, msg) => {
    try {
      const r = await call("PUT", `/api/posts/${pid}/igmusic`, { track });
      const i = S.posts.findIndex((x) => x.id === pid);
      if (i >= 0) S.posts[i] = r.post;
      ig.open = false;
      paintIgm();
      updateView();
      toast(msg);
    } catch (err) {
      toast(err.message);
    }
  };
  if (act === "remove") return save(null, "Instagram music removed");
  if (t.dataset.igmUse !== undefined) {
    const track = ig.tracks[Number(t.dataset.igmUse)];
    if (track) return save(track, `“${track.title}” will play on Instagram`);
  }
}

/* ---------------- feedback on a post ---------------- */

function feedbackHtml(p) {
  if (PENDING.includes(p.status) || p.status === "failed" || !modal.fb) return "";
  const fb = modal.fb;
  const what = p.kind === "reel" ? "videos" : "posts";
  return `<div class="fb">
    <div class="fb-head">
      <div><b>How do you feel about this one?</b><span>It shapes your next ${what}. This one stays as it is.</span></div>
      <div class="thumbs"><button data-fb="up" class="${fb.liked === true ? "on" : ""}" title="I like it">👍</button><button data-fb="down" class="${fb.liked === false ? "on" : ""}" title="Not for me">👎</button></div>
    </div>
    <div class="fb-say">
      <textarea id="fb-text" placeholder="Say why, e.g. love the magazine look, but it's a bit fast and the music is too sad">${esc(fb.text)}</textarea>
      <button class="mic small" data-mic="fb-text" title="Say it"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/></svg></button>
    </div>
    <div class="btnrow"><button class="btn small" data-fb="send" ${fb.sending ? "disabled" : ""}>${fb.sending ? "Thinking…" : "Tell me"}</button></div>
    ${fb.reply ? `<div class="fb-reply"><div class="bubble me">${esc(fb.reply)}</div>${gotChips(fb.entry, fb.added)}</div>` : ""}
  </div>`;
}

async function onFeedback(kind) {
  if (!modal?.fb) return;
  const pid = modal.id;
  const fb = modal.fb;
  const ta = $("#fb-text");
  const text = (ta?.value || "").trim();
  if (kind === "up" || kind === "down") {
    const want = kind === "up";
    fb.liked = fb.liked === want ? null : want;
    // a thumb on its own is enough; with words, wait for "Tell me"
    if (text || fb.liked === null) return paintModal(true);
  } else if (!text && fb.liked === null) return toast("Tap a thumb or tell me what you think.");
  if (rec) rec.stop();
  fb.sending = true;
  paintModal(true);
  try {
    const r = await call("POST", `/api/posts/${pid}/feedback`, { liked: fb.liked, text });
    if (r.style) S.style = r.style;
    if (r.voice) S.voice = r.voice;
    Object.assign(fb, { reply: r.reply, entry: r.entry, added: r.added || [], text: "" });
    const box = $("#fb-text");
    if (box) box.value = "";
  } catch (err) {
    toast(err.message);
  }
  fb.sending = false;
  if (modal?.id === pid) paintModal(true);
}

/* ---------------- My style ---------------- */

const DESIGN_INFO = {
  bold: ["Bold", "Big heavy words, brand colours, rolling numbers"],
  notes: ["Notes & texts", "Looks like your iPhone: notes and text messages"],
  editorial: ["Magazine", "A printed magazine page with an elegant serif"],
  cinematic: ["Cinematic", "A short film: footage, black bars, very few words"],
  free: ["Free", "A new layout designed for every reel, following your feedback and inspiration"],
};
const LEVELS = [["never", "Never"], ["less", "Less"], ["normal", "Normal"], ["more", "More"]];
const levelOf = (w) => (w <= 0 ? "never" : w < 0.8 ? "less" : w < 1.5 ? "normal" : "more");
const FEEL = [
  ["pace", "Pace", [["slow", "Slow"], ["calm", "Calm"], ["lively", "Lively"]]],
  ["footage", "Video footage", [["none", "None"], ["less", "Less"], ["normal", "Some"], ["more", "More"]]],
  ["words", "Words on screen", [["fewer", "Fewer"], ["normal", "Normal"], ["more", "More"]]],
  ["hooks", "How reels open", [["questions", "Questions"], ["statements", "Statements"], ["mix", "A mix"]]],
  ["musicOn", "Music", [["on", "With music"], ["off", "No music"]]],
  ["sfx", "Sound effects", [["off", "Off"], ["soft", "Soft"], ["normal", "Normal"]]],
  ["sparkles", "Sparkles", [["on", "On"], ["off", "Off"]]],
  ["explore", "Try new things", [["rarely", "Rarely"], ["sometimes", "Sometimes"], ["often", "Often"]]],
];
const FROM = { feedback: "Your thoughts on a post", talk: "You told me", skip: "You skipped a post", change: "You asked for a change", reset: "Started again" };

function styleView() {
  return `<header class="page"><div><h1>My <i>style</i></h1><p>How I make your posts, learned from what you tell me. Change anything here, or just tell me on any post.</p></div>
    <button class="btn small ghost" data-style-reset>Start again</button></header>
  <div id="style-body"></div>`;
}

function styleBody() {
  const st = S.style?.settings;
  if (!st) return `<div class="card"><div class="hint">Loading…</div></div>`;
  const seg = (setting, cur, opts) =>
    `<div class="seg mini-seg">${opts.map(([v, l]) => `<button data-st="${setting}" data-to="${v}" class="${cur === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const row = (name, desc, control, lead = "") =>
    `<div class="st-row">${lead}<div class="st-name"><b>${name}</b>${desc ? `<span>${desc}</span>` : ""}</div>${control}</div>`;
  const designs = Object.entries(DESIGN_INFO).map(([k, [n, d]]) => row(n, d, seg(`design.${k}`, levelOf(st.design[k] ?? 1), LEVELS))).join("");
  const feels = FEEL_OPTS.map(([k, n]) => row(n, FEEL_HINT[k].split(": ")[1], seg(`feel.${k}`, levelOf(st.feel?.[k] ?? 1), LEVELS))).join("");
  const colours = Object.entries(TONES).map(([k, n]) => row(n, "", seg(`tone.${k}`, levelOf(st.tone[k] ?? 1), LEVELS), `<span class="sw ${k}"></span>`)).join("");
  const feel = FEEL.map(([k, n, opts]) => row(n, "", seg(k, k === "sparkles" ? (st.sparkles ? "on" : "off") : st[k], opts))).join("");
  const music = (S.music || [])
    .map((m) =>
      row(m.title, m.mood, seg(`music.${m.file}`, levelOf(st.music[m.file] ?? 1), LEVELS), `<button class="mplay ${previewFile === m.file ? "on" : ""}" data-play="${m.file}" title="Listen">${previewFile === m.file ? "❚❚" : "▶"}</button>`),
    )
    .join("");
  const learned = (S.style.history || [])
    .filter((h) => !h.quiet && h.from !== "manual" && (h.changes.length || h.notes?.length || h.from === "reset"))
    .slice()
    .reverse()
    .slice(0, 30)
    .map((h) => {
      const notes = (h.notes || []).map((id) => S.voice.notes.find((n) => n.id === id)).filter(Boolean);
      const when = new Date(h.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      return `<div class="learn"><div class="when-sm">${when} · ${FROM[h.from] || ""}</div>${h.said ? `<div class="said">“${esc(h.said)}”</div>` : ""}${gotChips(h, notes)}</div>`;
    })
    .join("");
  return `<div class="row st-cols">
      <div class="card"><h2>Reel designs</h2><div class="sub">How often each look is used.</div>${designs}</div>
      <div class="card"><h2>Feel</h2><div class="sub">For every video.</div>${feel}</div>
    </div>
    <div class="row st-cols">
      <div class="card"><h2>Colours</h2><div class="sub">How often each colour theme is used.</div>${colours}</div>
      <div class="card"><h2>What I've learned</h2><div class="sub">Tap × to undo anything I got wrong.</div>${learned || `<div class="hint">Nothing yet. Open any post and tell me what you think of it.</div>`}</div>
    </div>
    <div class="row st-cols">
      <div class="card"><h2>Feel</h2><div class="sub">The tone of voice of your posts.</div>${feels}</div>
      <div class="card"><h2>Your logo</h2><div class="sub">Shown on the end card of every reel and at the bottom of images.</div>
        <div class="logo-box">${S.logo ? `<img src="/api/logo?v=${logoVersion}" alt="Your logo">` : `<div class="hint">No logo yet, so your name is shown in type. A PNG with a see-through background works best.</div>`}</div>
        <div class="btnrow"><label class="btn small">${S.logo ? "Change logo" : "Upload logo"}<input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>${S.logo ? `<button class="btn small ghost" data-logo-remove>Remove</button>` : ""}</div>
        <div class="hint" style="margin-top:8px">New posts use it straight away. Posts already made keep how they look until you edit them.</div>
      </div>
    </div>
    <div class="card"><h2>Music</h2><div class="sub">Press ▶ to listen.</div><div class="st-music">${music}</div></div>`;
}

let previewAudio = null;
let previewFile = null;
function stopPreview() {
  if (previewAudio) previewAudio.pause();
  previewAudio = null;
  previewFile = null;
}
function togglePreview(file) {
  const same = previewFile === file;
  stopPreview();
  if (!same) {
    $("#modal video")?.pause();
    previewAudio = new Audio(/^(\/|https?:)/.test(file) ? file : `/music/${encodeURIComponent(file)}`);
    previewAudio.volume = 0.7;
    previewAudio.play().catch(() => toast("Couldn't play that track."));
    previewAudio.onended = () => {
      stopPreview();
      markPlaying();
    };
    previewFile = file;
  }
  markPlaying();
}
/** Show which ▶ is playing, without redrawing anything (so a reel in the post window keeps its place). */
function markPlaying() {
  $$("[data-play]").forEach((b) => {
    const on = b.dataset.play === previewFile;
    b.classList.toggle("on", on);
    b.textContent = on ? "❚❚" : "▶";
  });
}

/* ---------------- modal ---------------- */

function openModal(id, mode = "view") {
  const p = S.posts.find((x) => x.id === id);
  if (!p) return;
  modal = { id, mode, tab: p.platforms[0] || "instagram", draft: { ...p.captions }, platforms: [...p.platforms], seen: `${p.status}:${p.version}`, fb: { liked: p.feedback?.liked ?? null, text: "", reply: "", entry: null, added: [], sending: false }, ig: { open: false, loading: false, q: "", tracks: [], queries: [], sample: false, error: null } };
  paintModal(true);
}

function paintModal(force) {
  const p = S.posts.find((x) => x.id === modal.id);
  const box = $("#modal");
  if (!p) {
    modal = null;
    box.hidden = true;
    return;
  }
  const sig = `${p.status}:${p.version}`;
  if (!force && sig === modal.seen) return;
  if (sig !== modal.seen) {
    modal.draft = { ...p.captions };
    modal.platforms = [...p.platforms];
    modal.seen = sig;
  }
  if (!modal.platforms.includes(modal.tab)) modal.tab = modal.platforms[0] || "instagram";
  const fbText = $("#fb-text");
  if (fbText) modal.fb.text = fbText.value;

  const mediaHtml = PENDING.includes(p.status)
    ? `<div class="busy" style="position:static;color:#AEB8CC;background:none"><div class="spinner"></div>${p.status === "changing" ? "Making your changes…" : "Working on it…"}</div>`
    : p.kind === "reel" && p.media?.file
      ? `<video src="${media(p.media.file)}" poster="${media(p.media.thumb)}" controls autoplay loop playsinline></video>`
      : p.media?.files?.length > 1
        ? carouselViewer(p)
        : p.media?.file
        ? `<img src="${media(p.media.file)}" alt="">`
        : `<div class="busy" style="position:static;background:none;color:#AEB8CC">${esc(p.error || "No preview")}</div>`;

  const capTabs = modal.platforms.length
    ? `<div class="captabs">${modal.platforms.map((pl) => `<button data-tab="${pl}" class="${modal.tab === pl ? "on" : ""}">${PLATFORMS[pl]}</button>`).join("")}</div>
       <textarea class="caption" id="caption">${esc(modal.draft[modal.tab] || "")}</textarea>`
    : `<div class="hint">Pick at least one platform.</div>`;

  let actions = "";
  if (p.status === "review" && modal.mode === "view")
    actions = `<div class="btnrow"><button class="btn small navy" data-m="approve">Approve</button><button class="btn small ghost" data-m="mode-change">Ask Claude to change</button></div>
      <div class="btnrow"><button class="btn small ghost" data-m="mode-edit">✎ Edit it myself</button><button class="btn small ghost" data-m="mode-reject">Skip</button></div>`;
  if (p.status === "review" && modal.mode === "change")
    actions = `<div><div class="lbl"><span>What should change?</span><button class="mic small" data-mic="m-note" title="Say it"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/></svg></button></div><textarea id="m-note" placeholder="e.g. Softer pink, slower, use a different photo, make the quote shorter…"></textarea>
      <div class="btnrow" style="margin-top:10px"><button class="btn small" data-m="change">Remake it</button><button class="btn small ghost" data-m="mode-view">Cancel</button></div></div>`;
  if (p.status === "review" && modal.mode === "reject")
    actions = `<div><div class="lbl"><span>Why skip it? (optional, helps me learn)</span><button class="mic small" data-mic="m-reason" title="Say it"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/></svg></button></div><textarea id="m-reason" placeholder="e.g. Too salesy, not my style, I've said this before…"></textarea>
      <div class="btnrow" style="margin-top:10px"><button class="btn small navy" data-m="reject">Skip this post</button><button class="btn small ghost" data-m="mode-view">Cancel</button></div></div>`;
  if (p.status === "approved")
    actions = `<div><div class="lbl"><span>Posting time</span></div>
      <input type="datetime-local" id="m-when" value="${p.schedule?.at || ""}">
      <div class="btnrow" style="margin-top:10px"><button class="btn small navy" data-m="set-when">Save time</button><button class="btn small ghost" data-m="auto-when">Next free slot</button></div>
      <div class="btnrow" style="margin-top:8px"><button class="btn small ghost" data-m="mode-edit">✎ Edit design</button><button class="btn small ghost" data-m="unapprove">Move back to review</button></div>
      <div style="margin-top:12px">${postingBadge(p, true)}</div></div>`;
  const editing = modal.mode === "edit" && ["review", "approved"].includes(p.status) && modal.edit;
  if (p.status === "failed")
    actions = `<div class="err">${esc(p.error || "")}</div><div class="btnrow"><button class="btn small" data-m="retry">Retry</button></div>`;

  $("#modal").innerHTML = `<button class="close" data-m="close">×</button>
    <div class="sheet">
      <div class="media">${mediaHtml}</div>
      <div class="side">
        <div><div class="lbl" style="margin-bottom:6px"><span>${esc(TEMPLATE_LABEL[p.template] || p.template)}${p.feel ? ` · ${esc(FEEL_OPTS.find(([k]) => k === p.feel)?.[1] || p.feel)}` : ""}${p.version > 1 ? ` · version ${p.version}` : ""}</span>
          ${p.media?.file && !PENDING.includes(p.status) ? `<span class="dl"><a href="/api/posts/${p.id}/download" download>⬇ Download</a>${p.kind === "reel" && p.props?.music ? `<a href="/api/posts/${p.id}/download?sound=0" download title="A copy with no sound, so you can add music on Instagram or TikTok">⬇ Without sound</a>` : ""}${p.media?.files?.length > 1 ? `<a href="#" data-m="dl-all" title="Every slide, one image each">⬇ All ${p.media.files.length} slides</a>` : ""}</span>` : ""}</div>
          <h3>${editing ? "Edit design" : p.status === "approved" ? "Approved" : p.status === "rejected" ? "Skipped" : "Review this post"}</h3></div>
        ${editing ? editorHtml(p) : `<div><div class="lbl"><span>Post on</span></div>
          <div class="ptoggle">${Object.keys(PLATFORMS).map((pl) => `<button data-plat="${pl}" class="${pl} ${modal.platforms.includes(pl) ? "on" : ""}">${PLATFORMS[pl]}</button>`).join("")}</div></div>
        <div><div class="lbl"><span>Caption</span><span class="link" data-m="save-captions" style="text-transform:none;letter-spacing:0">Save edits</span></div>${capTabs}</div>
        ${actions}
        ${p.kind === "reel" && !PENDING.includes(p.status) && p.status !== "failed" ? `<div id="igm-box">${igMusicInner(p)}</div>` : ""}
        ${feedbackHtml(p)}`}
        ${p.notes?.length ? `<div class="history"><div class="lbl" style="margin:0"><span>Your notes on this post</span></div>${p.notes.map((n) => `<div>“${esc(n.text)}”</div>`).join("")}</div>` : ""}
      </div>
    </div>`;
  const vid = $("#modal video");
  if (vid) vid.play().catch(() => {
    vid.muted = true;
    vid.play().catch(() => {});
  });
  box.hidden = false;
}

function closeModal() {
  stopPreview();
  modal = null;
  $("#modal").hidden = true;
  $("#modal").innerHTML = "";
}

function stashEditor() {
  if (!modal?.edit) return;
  const all = readEditor();
  for (const k of ["tone", "pace", "look", "sparkles", "photos", "design", "withMusic"]) delete all[k];
  modal.edit.props = { ...modal.edit.props, ...all };
}

function stashCaption() {
  const ta = $("#caption");
  if (ta && modal) modal.draft[modal.tab] = ta.value;
}

/* ---------------- actions ---------------- */

async function act(fn, ok) {
  try {
    await fn();
    if (ok) toast(ok);
  } catch (e) {
    toast(e.message);
  }
  refresh();
}

const approve = (id, extra = {}) => act(() => call("POST", `/api/posts/${id}/approve`, extra), "Approved and added to the calendar");

document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-muse],[data-insp],[data-help],[data-helpex],[data-health-x],[data-tidy],[data-biz],[data-evpick],[data-mine-del],[data-igm],[data-igm-use],[data-igq],[data-pmode],[data-pkey-save],[data-pkey-remove],[data-pcheck],[data-logo-remove],[data-fb],[data-undo],[data-forget-note],[data-st],[data-play],[data-style-reset],[data-mic],[data-send],[data-delnote],[data-addnote],[data-delpillar],[data-addpillar],[data-style],[data-pick],[data-additem],[data-rmitem],[data-act],[data-go],[data-m],[data-tab],[data-plat],[data-week],[data-addslot],[data-add],[data-rm],[data-forget],#nav a[data-view],#format button,#mix .chip,#rtabs button,#gen-btn,#save-taste");
  if (!t) {
    if (e.target.id === "modal") closeModal();
    return;
  }

  // feedback, undo and My style
  if (t.dataset.fb) return onFeedback(t.dataset.fb);
  if (t.dataset.undo) {
    const [entry, index] = t.dataset.undo.split("|");
    try {
      S.style = (await call("POST", "/api/style/undo", { entry, index: Number(index) })).style;
      toast("Undone");
      repaintLearning();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (t.dataset.forgetNote) {
    const nid = t.dataset.forgetNote;
    try {
      S.voice = (await call("DELETE", `/api/voice/${nid}`)).voice;
      if (modal?.fb) modal.fb.added = modal.fb.added.filter((n) => n.id !== nid);
      for (const k in lastTalk) lastTalk[k].added = (lastTalk[k].added || []).filter((n) => n.id !== nid);
      toast("Forgotten");
      repaintLearning();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (t.dataset.st) {
    try {
      S.style = (await call("PUT", "/api/style", { setting: t.dataset.st, to: t.dataset.to })).style;
      updateView();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (t.dataset.play) return togglePreview(t.dataset.play);
  // Instagram music
  if (t.dataset.igm || t.dataset.igmUse || t.dataset.igq) return onIgMusic(t);

  // My media: which kind of upload
  if (t.dataset.muse) {
    mediaUse = t.dataset.muse;
    return updateView();
  }
  // Create: follow one inspiration example for this batch
  if (t.dataset.insp !== undefined) {
    form.inspiration = form.inspiration === t.dataset.insp || !t.dataset.insp ? "" : t.dataset.insp;
    saveForm();
    $$("[data-insp]").forEach((b) => b.classList.toggle("on", (b.dataset.insp || "") === (form.inspiration || "")));
    return;
  }

  // Help & changes
  if (t.dataset.helpex) {
    const box = $("#help-text");
    if (box) (box.value = t.dataset.helpex), box.focus();
    return;
  }
  if (t.dataset.help === "send") {
    if (rec) rec.stop();
    const text = ($("#help-text")?.value || "").trim();
    if (!text) return toast("Tell me what's wrong or what you'd like changed.");
    t.disabled = true;
    try {
      const r = await call("POST", "/api/changes", { request: text });
      S.changes = r.changes;
      $("#help-text").value = "";
      toast("On it. You can carry on using the studio.");
    } catch (err) {
      toast(err.message);
    }
    t.disabled = false;
    return updateView();
  }
  if (t.dataset.help === "undo") {
    if (!confirm("Undo this change? The studio will go back to how it was before it, and restart.")) return;
    try {
      S.changes = (await call("POST", `/api/changes/${t.dataset.id}/undo`)).changes;
      toast("Undone. Restarting…");
    } catch (err) {
      toast(err.message);
    }
    return updateView();
  }
  if (t.dataset.healthX !== undefined) {
    healthHidden = JSON.stringify(S.health || []);
    return paintHealth();
  }

  // Voice of Anna tidy-up
  if (t.dataset.tidy) {
    const undo = t.dataset.tidy === "undo";
    if (undo && !confirm("Put your notes back the way they were before the tidy-up?")) return;
    t.disabled = true;
    if (!undo) t.textContent = "Tidying…";
    try {
      const r = await call("POST", undo ? "/api/voice/untidy" : "/api/voice/tidy");
      S.voice = r.voice;
      toast(undo ? "Notes put back" : r.tidy?.summary || "Notes tidied");
    } catch (err) {
      toast(err.message);
    }
    return updateView();
  }

  // My business
  if (t.dataset.biz) return onBusiness(t);
  if (t.dataset.evpick) {
    const ev = (S.business?.events || []).find((x) => x.id === t.dataset.evpick);
    const box = $("#event-brief");
    if (ev && box) {
      box.value = [ev.title, ev.date ? new Date(ev.date + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : "", ev.details].filter(Boolean).join(", ");
      form.eventBrief = box.value;
      saveForm();
    }
    return;
  }

  // her media
  if (t.dataset.mineDel) {
    const m = (S.mine || []).find((x) => x.id === t.dataset.mineDel);
    if (!m || !confirm(`Remove this ${m.kind} from your library? Posts already made keep it.`)) return;
    try {
      await call("DELETE", `/api/mine/${m.id}`);
      S.mine = S.mine.filter((x) => x.id !== m.id);
      updateView();
      toast("Removed");
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  // auto-posting settings
  if (t.dataset.pmode) {
    if (t.dataset.pmode === "live" && !confirm("Go live? Approved posts with a time in the future will be scheduled in Zernio and published at their time.")) return;
    return savePosting({ mode: t.dataset.pmode }, t.dataset.pmode === "live" ? "Live: approved posts will go out at their time" : "Mode changed");
  }
  if (t.dataset.pkeySave !== undefined) {
    const k = $("#pkey").value.trim();
    if (!k) return $("#pkey").focus();
    await savePosting({ apiKey: k }, "Key saved");
    return checkPosting();
  }
  if (t.dataset.pkeyRemove !== undefined) {
    if (!confirm("Remove the Zernio key? The studio goes back to test mode.")) return;
    return savePosting({ apiKey: "" }, "Key removed");
  }
  if (t.dataset.pcheck !== undefined) return checkPosting();
  if (t.dataset.logoRemove !== undefined) {
    if (!confirm("Remove your logo? New posts will show your name in type instead.")) return;
    try {
      await call("DELETE", "/api/logo");
      S.logo = false;
      updateView();
      toast("Logo removed");
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (t.dataset.styleReset !== undefined) {
    if (!confirm("Start your style again from scratch? Your notes on Voice of Anna stay.")) return;
    try {
      S.style = (await call("POST", "/api/style/reset")).style;
      updateView();
      toast("Started again");
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (t.matches("#nav a[data-view]")) {
    stopPreview();
    view = t.dataset.view;
    closeModal();
    renderView();
    paint();
    return;
  }
  if (t.dataset.go) {
    view = t.dataset.go;
    renderView();
    paint();
    return;
  }

  // her own content types
  if (t.dataset.delpillar) {
    const id = t.dataset.delpillar;
    try {
      const { customPillars } = await call("DELETE", `/api/pillars/${id}`);
      S.customPillars = customPillars;
      form.mix = form.mix.filter((x) => x !== id);
      saveForm();
      $("#mix").innerHTML = chipsHtml();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (t.dataset.addpillar !== undefined) return addPillar();

  // style buttons (create page or editor)
  if (t.dataset.style) {
    const key = t.dataset.style;
    let val = t.dataset.val;
    if ((key === "sparkles" || key === "withMusic") && val !== "auto") val = val === "true";
    const target = t.dataset.scope === "form" ? form.style : modal?.edit?.style;
    if (!target) return;
    target[key] = val;
    $$(`[data-style="${key}"][data-scope="${t.dataset.scope}"]`).forEach((b) => b.classList.toggle("on", b === t));
    if (key === "feel" && $(".feel-hint")) $(".feel-hint").textContent = FEEL_HINT[val] || FEEL_HINT.auto;
    if (key === "design" && $(".design-hint")) $(".design-hint").textContent = (DESIGN_DESC[val] || DESIGN_DESC.mix) + ".";
    if (t.dataset.scope === "form") saveForm();
    return;
  }

  // editor: photos and points
  if (t.dataset.pick && modal?.edit) {
    stashEditor();
    const f = t.dataset.pick;
    if (t.dataset.multi === "1") {
      const list = modal.edit.photos;
      const i = list.indexOf(f);
      if (i >= 0) {
        if (list.length > 1) list.splice(i, 1);
      } else if (list.length < 4) list.push(f);
      else toast("Up to 4 photos. Untick one first.");
    } else modal.edit.props.photo = f;
    return paintModal(true);
  }
  if (t.dataset.additem !== undefined && modal?.edit) {
    stashEditor();
    modal.edit.props.items.push({ title: "", body: "" });
    return paintModal(true);
  }
  if (t.dataset.rmitem !== undefined && modal?.edit) {
    stashEditor();
    modal.edit.props.items.splice(Number(t.dataset.rmitem), 1);
    return paintModal(true);
  }

  // create form
  if (t.matches("#format button")) {
    form.format = t.dataset.v;
    $$("#format button").forEach((b) => b.classList.toggle("on", b === t));
    $("#style-box").innerHTML = styleControls(form.style, form.format !== "images", "form");
    return saveForm();
  }
  if (t.matches("#mix .chip")) {
    const v = t.dataset.v;
    form.mix = form.mix.includes(v) ? form.mix.filter((x) => x !== v) : [...form.mix, v];
    t.classList.toggle("on", form.mix.includes(v));
    $("#client-box").hidden = !form.mix.includes("client");
    $("#event-box").hidden = !form.mix.includes("event");
    return saveForm();
  }
  if (t.id === "gen-btn") {
    form.topic = $("#topic").value;
    form.clientBrief = $("#client-brief")?.value || "";
    form.eventBrief = $("#event-brief")?.value || "";
    saveForm();
    t.disabled = true;
    return act(() => call("POST", "/api/generate", form), `Creating ${form.count} post${form.count > 1 ? "s" : ""}…`);
  }

  // review tabs
  if (t.matches("#rtabs button")) {
    reviewFilter = t.dataset.v;
    $$("#rtabs button").forEach((b) => b.classList.toggle("on", b === t));
    return updateView();
  }

  // cards
  const id = t.dataset.id;
  switch (t.dataset.act) {
    case "open": return openModal(id);
    case "approve": return approve(id);
    case "open-change": return openModal(id, "change");
    case "open-reject": return openModal(id, "reject");
    case "retry": return act(() => call("POST", `/api/posts/${id}/retry`), "Trying again");
    case "send": return act(() => call("POST", `/api/posts/${id}/send`), "Sending to Zernio");
    case "restore": return act(() => call("POST", `/api/posts/${id}/restore`), "Moved back to review");
    case "delete":
      if (confirm("Delete this post for good?")) return act(() => call("DELETE", `/api/posts/${id}`), "Deleted");
      return;
  }

  // calendar
  if (t.dataset.week !== undefined) {
    const w = Number(t.dataset.week);
    weekOffset = w === 0 ? 0 : weekOffset + w;
    return updateView();
  }
  if (t.dataset.addslot) {
    const [pl, d] = t.dataset.addslot.split("|");
    const slots = structuredClone(S.settings.slots);
    (slots[pl] ||= []).push({ day: Number(d), time: "12:00" });
    return act(() => call("PUT", "/api/settings", { slots }), "Posting time added");
  }

  // Voice of Anna
  if (t.dataset.mic) return toggleMic(t.dataset.mic, t);
  if (t.dataset.send) return sendTalk(t.dataset.send);
  if (t.dataset.delnote) {
    try {
      S.voice = (await call("DELETE", `/api/voice/${t.dataset.delnote}`)).voice;
      updateView();
      toast("Forgotten");
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (t.dataset.addnote) {
    const input = $(`[data-addnote-input="${t.dataset.addnote}"]`);
    const text = input.value.trim();
    if (!text) return input.focus();
    try {
      S.voice = (await call("POST", "/api/voice", { kind: t.dataset.addnote, text })).voice;
      updateView();
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  // modal
  if (!modal) return;
  if (t.dataset.tab) {
    stashCaption();
    modal.tab = t.dataset.tab;
    return paintModal(true);
  }
  if (t.dataset.plat) {
    stashCaption();
    const pl = t.dataset.plat;
    modal.platforms = modal.platforms.includes(pl) ? modal.platforms.filter((x) => x !== pl) : [...modal.platforms, pl];
    if (!modal.draft[pl]) modal.draft[pl] = firstCaption(S.posts.find((x) => x.id === modal.id));
    modal.tab = modal.platforms.includes(pl) ? pl : modal.platforms[0];
    return paintModal(true);
  }
  const m = t.dataset.m;
  const pid = modal.id;
  if (m === "close") return closeModal();
  if (m === "slide-prev" || m === "slide-next") {
    const n = S.posts.find((x) => x.id === pid)?.media?.files?.length || 1;
    modal.slide = ((modal.slide || 0) + (m === "slide-next" ? 1 : n - 1)) % n;
    return paintModal(true);
  }
  if (m === "dl-all") {
    e.preventDefault();
    const n = S.posts.find((x) => x.id === pid)?.media?.files?.length || 0;
    for (let i = 1; i <= n; i++)
      setTimeout(() => {
        const a = document.createElement("a");
        a.href = `/api/posts/${pid}/download?page=${i}`;
        a.download = "";
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, i * 400);
    return toast(`Downloading ${n} slides`);
  }
  if (m && m.startsWith("mode-")) {
    stashCaption();
    modal.mode = m.slice(5);
    if (modal.mode === "edit") startEdit(S.posts.find((x) => x.id === modal.id));
    paintModal(true);
    $("#m-note, #m-reason")?.focus();
    return;
  }
  if (m === "save-captions") {
    stashCaption();
    return act(() => call("PUT", `/api/posts/${pid}/captions`, { captions: modal.draft, platforms: modal.platforms }), "Captions saved");
  }
  if (m === "approve") {
    stashCaption();
    if (!modal.platforms.length) return toast("Pick at least one platform.");
    const body = { captions: modal.draft, platforms: modal.platforms };
    closeModal();
    return approve(pid, body);
  }
  if (m === "change") {
    const note = $("#m-note").value.trim();
    if (!note) return toast("Tell me what to change.");
    closeModal();
    return act(() => call("POST", `/api/posts/${pid}/change`, { note }), "Remaking it with your note");
  }
  if (m === "reject") {
    const reason = $("#m-reason").value.trim();
    closeModal();
    return act(() => call("POST", `/api/posts/${pid}/reject`, { reason }), "Skipped");
  }
  if (m === "save-edit") {
    const props = readEditor();
    closeModal();
    return act(() => call("PUT", `/api/posts/${pid}/props`, { props }), "Saved. Updating the preview…");
  }
  if (m === "retry") return act(() => call("POST", `/api/posts/${pid}/retry`), "Trying again");
  if (m === "set-when") {
    const at = $("#m-when").value;
    if (!at) return toast("Pick a date and time.");
    return act(() => call("PUT", `/api/posts/${pid}/schedule`, { at: at.slice(0, 16) }), "Time saved");
  }
  if (m === "auto-when") return act(() => call("PUT", `/api/posts/${pid}/schedule`, { auto: true }), "Moved to the next free slot");
  if (m === "unapprove") {
    closeModal();
    return act(() => call("POST", `/api/posts/${pid}/restore`), "Moved back to review");
  }
});

document.addEventListener("input", (e) => {
  if (e.target.id === "count") {
    form.count = Number(e.target.value);
    e.target.style.setProperty("--fill", `${((form.count - 1) / 9) * 100}%`);
    $("#count-out").innerHTML = `${form.count}<small>post${form.count > 1 ? "s" : ""}</small>`;
    $("#gen-btn").textContent = `✦ Create ${form.count} post${form.count > 1 ? "s" : ""}`;
    saveForm();
  }
  if (e.target.id === "topic") (form.topic = e.target.value), saveForm();
  if (e.target.id === "client-brief") (form.clientBrief = e.target.value), saveForm();
  if (e.target.id === "event-brief") (form.eventBrief = e.target.value), saveForm();
  if (e.target.id === "igm-q" && modal) modal.ig.q = e.target.value;
  if (e.target.closest?.("#biz-body")) {
    bizDirty = true;
    const st = $("#biz-state");
    if (st) st.textContent = "Unsaved changes";
  }
});

async function savePosting(body, ok) {
  try {
    S.posting = (await call("PUT", "/api/posting", body)).posting;
    if (ok) toast(ok);
  } catch (err) {
    toast(err.message);
  }
  if (view === "settings") $("#settings-body").innerHTML = settingsBody();
  paint();
}
async function checkPosting() {
  toast("Checking Zernio…");
  try {
    S.posting = (await call("POST", "/api/posting/check")).posting;
    const n = (S.posting.accountList || []).length;
    toast(S.posting.hasKey ? (n ? `Connected: ${n} account${n > 1 ? "s" : ""} found` : "Connected, but no accounts yet. Connect them in Zernio.") : "Test mode is ready");
  } catch (err) {
    toast(err.message);
  }
  if (view === "settings") $("#settings-body").innerHTML = settingsBody();
}

let logoVersion = Date.now();
async function uploadLogo(file) {
  if (!file) return;
  if (file.size > 4 * 1024 * 1024) return toast("That image is over 4 MB. Please use a smaller one.");
  const dataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  try {
    await call("POST", "/api/logo", { dataUrl });
    S.logo = true;
    logoVersion = Date.now();
    updateView();
    toast("Logo saved. New posts will use it.");
  } catch (err) {
    toast(err.message);
  }
}

document.addEventListener("change", (e) => {
  if (e.target.id === "logo-file") return uploadLogo(e.target.files?.[0]);
  if (e.target.id === "mine-files") return uploadMine([...e.target.files]);
  if (e.target.dataset.mineDesc) {
    const id = e.target.dataset.mineDesc;
    return call("PUT", `/api/mine/${id}`, { describes: e.target.value })
      .then((r) => {
        const i = S.mine.findIndex((x) => x.id === id);
        if (i >= 0) S.mine[i] = r.item;
        toast("Description saved");
      })
      .catch((err) => toast(err.message));
  }
  if (e.target.dataset.pacct) return savePosting({ accounts: { [e.target.dataset.pacct]: e.target.value } }, "Account saved");
  const s = e.target.dataset.slot;
  if (!s) return;
  const [pl, d, old] = s.split("|");
  const slots = structuredClone(S.settings.slots);
  const list = slots[pl] || [];
  const i = list.findIndex((x) => Number(x.day) === Number(d) && x.time === old);
  if (i < 0) return;
  if (e.target.value) list[i].time = e.target.value;
  else list.splice(i, 1);
  act(() => call("PUT", "/api/settings", { slots }), "Posting times saved");
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset.addnoteInput) {
    e.preventDefault();
    $(`[data-addnote="${e.target.dataset.addnoteInput}"]`).click();
  }
  if (e.key === "Enter" && e.target.id === "new-pillar") {
    e.preventDefault();
    addPillar();
  }
  if (e.key === "Enter" && e.target.id === "igm-q") {
    e.preventDefault();
    if (modal) igSearch(e.target.value.trim());
  }
  if (e.key === "Escape" && modal) closeModal();
});

/* drag posts between days */
document.addEventListener("dragstart", (e) => {
  const el = e.target.closest("[data-drag]");
  if (el) e.dataTransfer.setData("text/plain", el.dataset.drag);
});
document.addEventListener("dragover", (e) => {
  const day = e.target.closest("[data-day]");
  if (!day) return;
  e.preventDefault();
  $$(".day.over").forEach((d) => d !== day && d.classList.remove("over"));
  day.classList.add("over");
});
document.addEventListener("dragleave", (e) => {
  const day = e.target.closest("[data-day]");
  if (day && !day.contains(e.relatedTarget)) day.classList.remove("over");
});
document.addEventListener("drop", (e) => {
  const day = e.target.closest("[data-day]");
  if (!day) return;
  e.preventDefault();
  day.classList.remove("over");
  const id = e.dataTransfer.getData("text/plain");
  const p = S.posts.find((x) => x.id === id);
  if (!p) return;
  const d = new Date(`${day.dataset.day}T00:00`);
  const slotTimes = Object.values(S.settings.slots).flat().filter((s) => Number(s.day) === d.getDay()).map((s) => s.time).sort();
  const time = p.schedule?.at?.slice(11) || slotTimes[0] || "19:00";
  act(() => call("PUT", `/api/posts/${id}/schedule`, { at: `${day.dataset.day}T${time}` }), `Moved to ${fmtWhen(`${day.dataset.day}T${time}`)}`);
});

refresh();
