import { getDb, getVoice, library } from "./store.mjs";
import { DESIGN_NAMES, FEEL_GUIDE, settingsMenu, styleBlock } from "./style.mjs";
import { businessBlock, testimonialBlock } from "./business.mjs";
import { getInspiration } from "./mine.mjs";

/** Design notes from examples she likes. With one picked for the batch, that one leads. */
const inspirationBlock = (chosen) => {
  const all = getInspiration();
  if (!all.length) return "";
  const one = all.find((m) => m.id === chosen);
  const fmt = (m) => `- "${m.title || "Inspiration"}": ${m.describes}${m.borrow?.length ? ` Borrow: ${m.borrow.join("; ")}.` : ""}`;
  return one
    ? `INSPIRATION FOR THIS BATCH (Anna picked this example: design the free layouts in its style, in her brand colours and fonts, never copying its words, logos or exact design)
${fmt(one)}`
    : `INSPIRATION (examples of designs Anna likes: let them guide your free layouts, in her brand colours and fonts, never copying their words, logos or exact design)
${all.slice(0, 6).map(fmt).join("\n")}`;
};

export const PILLARS = {
  quote: "Inspirational quotes (Queen of Hearts style)",
  advice: "Relationship advice",
  "self-love": "Self-love",
  stat: "A statistic with the insight behind it",
  dates: "London date ideas",
  client: "Seeking a partner for one of Anna's clients",
  event: "An event Anna is hosting (use only the details she gives)",
  testimonial: "A client's kind words (a real testimonial)",
};

/** Built-in pillars plus the ones Anna has added herself. */
export const getPillars = () => {
  const all = { ...PILLARS };
  for (const c of getDb().settings.customPillars || []) all[c.id] = c.label;
  return all;
};

const PLATFORM_RULES = `Platforms (choose for each post; default rules):
- Reels: instagram, facebook, tiktok, and linkedin only if it is a stat reel.
- Events: instagram, facebook, linkedin (and tiktok for a reel).
- Quotes and self-love: instagram, facebook. Not linkedin.
- Advice and stats: instagram, facebook, linkedin.
- Client seeking: instagram, facebook, linkedin.
- Date ideas: instagram, facebook.

Captions (write one per chosen platform, same idea, different style):
- instagram: 2-5 short lines, warm, first line is a hook, a gentle prompt to save, share or comment, then 3-6 relevant hashtags on the last line (e.g. #londondating #matchmaking #selflove). Emojis sparingly (0-2).
- facebook: conversational, 2-4 sentences, no hashtag wall (0-2 hashtags). Can invite people to message or to Anna's events.
- linkedin: Anna's founder voice, 3-6 short paragraphs, the insight first, professional but human, 0-3 hashtags, no emojis.
- tiktok (reels only): 1-2 short punchy lines that make people watch to the end, casual and real, then 3-5 hashtags (e.g. #datingadvice #londonsingles #datingover40). No hard sell.
Never hard-sell. At most a soft line like "If you'd like help, my door is open."`;

/** Everything Anna has told the studio, grouped. Guidance, not a cage. */
const voiceBlock = () => {
  const notes = getVoice().notes;
  const list = (kind) => notes.filter((n) => n.kind === kind).map((n) => `- ${n.text}`).join("\n") || "- (nothing yet)";
  return `VOICE OF ANNA (in her own words, collected from what she has told the studio)
Use this as guidance and inspiration, not as rigid rules. You may try fresh ideas and formats as long as they would suit her.
Her stories and opinions are your best material: weave them in often (anonymised, never naming clients).

What she likes:
${list("like")}

What she'd rather avoid:
${list("avoid")}

Her stories and experiences:
${list("story")}

Her opinions and beliefs:
${list("opinion")}

Ideas she wants covered at some point:
${list("idea")}

Her firm rules (always respect these):
${list("rule")}`;
};

const QUALITY = `HOW TO WRITE (do this silently before answering)
1. For each post, think of several hooks and keep the strongest. The first line must stop the scroll.
2. Give each post a job: SAVE (useful), SHARE (relatable, "this is so me"), COMMENT (invites an answer) or TRUST (Anna's experience and expertise). Mix the jobs across a batch.
3. Edit like a tough magazine editor. Check every post:
   - Specific, not generic. Could only Anna have said this? If any account could post it, rewrite it.
   - Sounds like Anna: warm, wise, gentle, British, never preachy.
   - Worth saving or sharing.
   - No clichés ("your person", "the one", "you deserve the world", "good things take time", "know your worth" as a slogan).
   - Any statistic explains why it is happening and what it means for finding love.
   - Short. Cut every word that isn't earning its place.
4. Only output the final, edited versions.`;

const summarise = (p) => {
  const pr = p.props || {};
  const scenes = Array.isArray(pr.scenes) ? pr.scenes.slice(0, 3).map((s) => [s.text, s.accent, s.title, s.top, s.bottom, s.caption].filter(Boolean).join(" ")) : [];
  const parts = [pr.hook, pr.kicker, pr.lead, pr.accent, pr.titleLead, pr.titleAccent, pr.titleTail, pr.statLead, pr.value, pr.headline, pr.title, pr.quote, ...scenes].filter(Boolean);
  const text = parts.join(" ") || String(p.captions?.instagram || "").split("\n")[0];
  return text.replace(/\s+/g, " ").slice(0, 140);
};

const historyBlock = () => {
  const posts = getDb().posts;
  const approved = posts.filter((p) => p.status === "approved").slice(-6);
  const rejected = posts.filter((p) => p.status === "rejected").slice(-6);
  // Long memory: every post made (skipped ones too), newest first, up to 300 short lines.
  const recent = posts.filter((p) => summarise(p)).slice(-300).reverse();
  return `POSTS ANNA APPROVED (do more like these):
${approved.length ? approved.map((p) => `- [${p.template}] ${summarise(p)}`).join("\n") : "- (none yet)"}

POSTS ANNA REJECTED (avoid this):
${rejected.length ? rejected.map((p) => `- [${p.template}] ${summarise(p)}${p.rejectReason ? ` — her reason: ${p.rejectReason}` : ""}`).join("\n") : "- (none yet)"}

EVERYTHING ALREADY MADE (most recent first; never repeat these ideas, hooks, quotes or stats, even reworded):
${recent.length ? recent.map((p) => `- ${summarise(p)}`).join("\n") : "- (none yet)"}`;
};

const SCENE_TYPES = `SCENE TYPES for story-reel (each scene is one JSON object; keep text short, it must be read in a few seconds)
- {"type":"hook","text":"4-8 words, a question or tease"}  scroll-stopping opener: one or two words at a time, each on its own full-screen brand colour, the last word in big italic. Best first scene.
- {"type":"title","kicker":"2-4 words","text":"max 40 chars","accent":"max 28 chars","mark":"underline|circle|highlight","clip":"footage file"}  opening line rises in, the accent gets a hand-drawn mark
- {"type":"quote","text":"max 45 chars","accent":"max 26 chars","mark":"underline|circle|highlight","clip":"footage file"}  big quote mark, quote rises in, accent hand-marked
- {"type":"polaroid","photo":"photo library file","caption":"handwritten, max 24 chars","text":"optional line under it, max 50 chars"}  a taped polaroid floats in with a handwritten caption
- {"type":"card","kicker":"2-4 words","text":"max 45 chars","accent":"max 30 chars","mark":"highlight|underline|circle","clip":"optional footage behind"}  a cream paper card slides up, signed "— Anna" (great for her opinions and advice)
- {"type":"photo","photo":"library file","text":"max 60 chars"}  full-screen still photo slowly moving, one line
- {"type":"list","title":"max 40 chars","items":["2-4 items, max 40 chars each"]}  points appear one by one
- {"type":"split","topLabel":"e.g. What people think / Myth","top":"max 60 chars","bottomLabel":"e.g. What I see / Truth","bottom":"max 60 chars"}  top line gets crossed out, the truth appears
- {"type":"number","lead":"max 50 chars","value":"exact library value","unit":"","label":"max 60 chars","bg":"optional berry"}  huge number rolls into place like a slot machine, rings ripple out (STATS ONLY)
- {"type":"bars","title":"max 24 chars, heavy capitals","accent":"max 22 chars, italic","bars":[{"label":"","value":0}],"unit":""}  glowing columns grow, the biggest is highlighted (STATS ONLY: copy a library chart's bars exactly, max 4)
- {"type":"change","title":"max 40 chars","points":[{"label":"year","value":"0"}],"unit":""}  then vs now: the year rolls forward, the value changes and a "+4.1 years" stamp lands, worked out automatically (STATS ONLY: copy a library line chart's points exactly)
- {"type":"cta","kicker":"optional","text":"max 34 chars","accent":"max 22 chars","button":"max 26 chars, e.g. Save this for later 🤍 / Send this to a friend","clip":"optional footage","photo":"optional"}  heavy lines + italic accent + a pill button, over footage. Great second-to-last scene.
- {"type":"line","title":"max 50 chars","points":[{"label":"","value":"0"}],"unit":""}  a line chart draws itself (STATS ONLY: copy a library chart's points exactly)
- {"type":"hearts","lead":"max 55 chars","filled":3,"total":10,"caption":"max 70 chars"}  hearts fill in to show a share or ratio (STATS ONLY; numbers must follow from a library figure)
- {"type":"outro","line":"optional, max 40 chars"}  brand end card, always last
TEXT LOOKS for title, quote and photo scenes: add "look" to change how the words are set (this matters most for variety):
- "bold": the signature look. Huge heavy capitals with the accent in big italic gradient script (keep text max 34 chars, accent max 22). Over footage the words sit low with a dark fade.
- "poster": huge stacked words filling the screen, magazine cover (best for short punchy lines)
- "caption": bold words in rounded boxes, native Instagram/TikTok style (best for questions and relatable lines)
- "handwritten": words written by hand on screen, with a hand-drawn underline (personal, tender)
- "sticker": each line on a tilted paper strip, scrapbook style (playful, notes-to-self)
- "frame": centred inside an elegant border that draws itself, invitation style (wise, timeless)
- "editorial": classic left-aligned serif with a hand-drawn mark
BACKGROUNDS ("bg"): "navy" = full-screen deep navy with a soft glow (any scene except photo/polaroid). "berry" = full-screen berry pink (bold-look title/quote, number, cta). "cream"/"blush" = light with dark text (title/quote with a look other than editorial, card, cta). A bg replaces footage.
DOODLES (Bold design only): a scene may add "doodle": "hearts" | "sparkle" | "arrow" | "rings", a small hand-drawn animation that draws itself in a top corner. Use 1-2 per bold reel where it adds warmth (hearts for love, sparkle for hope, arrow to point at a key line, rings for commitment), never on every scene.
Any scene except charts may add "clip" (FOOTAGE LIBRARY file) for a moving video background. Each scene may add "transition":"fade"|"slide"|"wipe". Light leaks are added between scenes automatically.

REEL VARIETY RULES
- Each reel has 4-6 scenes and uses at least 3 different scene types.
- No two reels in a batch may start with the same scene type or follow the same sequence.
- Not every reel needs a statistic. Quote, advice, self-love and date-idea reels use title, quote, photo, list and split scenes.
- Use different photos across scenes and reels.
- Every reel sets "design" in its props (see REEL DESIGNS), using the designs given in TASK in order.
- In "free" reels every scene except the outro is a "layout" (see FREE LAYOUTS); the other scene types and the bold-only rules don't apply.
- In "bold" reels only: open with a "hook" scene or a "bold" title, use the "bold" look at least once, put at least 2 scenes on a solid brand colour, and footage behind 1-2 scenes.
- In "bold" reels, add a "doodle" to 1 or 2 scenes (see DOODLES), choosing the one that fits the words.
- Stat reels: pair the figures with real feeling, e.g. hook -> number -> bars or change -> the why in Anna's words -> cta.
- End most reels with a "cta" scene before the outro.
- Include a polaroid or a card in some reels, and vary the hand-drawn marks (underline, circle, highlight).
- Pick a "music" track whose mood fits the reel; vary tracks across a batch.
- Use at least 3 different text looks in every reel, never the same look twice in a row, and give each reel a different mix.`;

const DESIGN_GUIDE = `REEL DESIGNS (set props.design; each one looks completely different, so write for it)
- "bold": designed motion graphics. Heavy capitals with italic gradient accents, full-screen brand colours, rolling numbers, glowing columns. Punchy.
- "notes": the reel looks like Anna's iPhone. Notes pages typed out letter by letter, checklists ticking, and text-message bubbles with typing dots (hooks, quotes and myth/truth splits arrive as messages). Write like a real note or text: casual, first person, short lines, no headline speak. Great for advice, lists and honest thoughts.
- "editorial": a printed magazine page. Cream paper, masthead, page numbers, an elegant high-contrast serif, photos in white frames with captions, roman numerals. Write like a magazine: a crafted headline, a refined italic line. Great for opinions, quotes, stats and self-love.
- "free": a new layout for every scene, designed by you from building blocks (see FREE LAYOUTS). The most varied design, and the one that follows her feedback and inspiration most closely.
- "cinematic": a short film. Full-screen footage behind every scene, letterbox bars, a film-title serif and small subtitles, slow dissolves. Very few words per scene, poetic and quiet. Pick a "clip" for every scene that matches its mood. Great for feelings, stories and self-love.
In notes, editorial and cinematic reels the text looks, marks and bg colours are ignored; just write the scenes.`;


export const FREE_GUIDE = `FREE LAYOUTS (reels with design "free": YOU design every scene; nothing is a template)
Each scene is {"type":"layout", ...}; end the reel with {"type":"outro"} as usual.
Positions are percentages of the safe area of a phone screen (x, y from the top-left; w = width; h = height). Elements are drawn in order (later ones on top).
{"type":"layout","duration":3-6 (seconds),"transition":"fade|slide-left|slide-right|slide-up|slide-down|wipe-left|wipe-right|wipe-up|iris|clock",
 "bg":{"kind":"color|gradient|photo|clip","color":"<palette>","from":"<palette>","to":"<palette>","angle":0-360,"file":"<photo or footage file>","region":"full|top|bottom|left|right|frame","dim":0-0.8,"overlay":"fade-bottom|fade-top|vignette"},
 "elements":[
  {"kind":"text","text":"...","font":"serif|serif-italic|sans|sans-bold|heavy|hand|label","size":"xs|s|m|l|xl|xxl","color":"<palette>","align":"left|center|right","box":{"x":0,"y":10,"w":100,"anchor":"top|center|bottom"},"anim":"rise|fade|type|words|letters|lines|slide-left|slide-right|scale|blur|drop|none","at":<seconds>,"highlight":"word(s) shown in the accent colour","mark":"underline|marker","chip":"<palette> (puts the text on a pill)"},
  {"kind":"shape","shape":"glow|block|line|circle|frame|heart|arc|dots","color":"<palette>","box":{"x":..,"y":..,"w":..,"h":..},"anim":"draw|fade|scale","at":..,"opacity":0.1-1},
  {"kind":"image","file":"<photo library file>","shape":"rect|round|circle|arch|polaroid","box":{..,"h":..},"tilt":-8 to 8,"caption":"(polaroid only, handwritten)","anim":"...","at":..},
  {"kind":"button","text":"max 26 chars","color":"<palette>","box":{..},"align":"left|center|right","at":..},
  {"kind":"counter","value":"exact stats-library value","unit":"...","box":{..},"align":"...","at":..},
  {"kind":"logo","box":{..}}
 ]}
Palette: navy, ink (near-black navy), midnight, cream, white, sand, blush, rose, peach, berry, slate, accent (the reel's colour theme).
Fonts: serif (elegant headline), serif-italic (the emotional line), sans (body), sans-bold, heavy (huge capitals, punchy), hand (handwritten note), label (small spaced capitals for a kicker).
Sizes: xs 30px, s 40, m 56, l 78, xl 108, xxl 150. Text shrinks itself to fit its box; unreadable colours are corrected; everything stays clear of Instagram's buttons.

HOW TO DESIGN FREE REELS (the point is that each one looks freshly designed, not templated)
- One focal point per scene and plenty of empty space. Usually 1-4 elements.
- Vary the composition from scene to scene and reel to reel: a left-aligned editorial column; a centred poster; words over the lower half of footage; a framed or arched photo beside text; one huge number; a line on a colour block; a polaroid with handwriting; a word-by-word statement. Never the same composition twice in a reel.
- Contrast of scale reads as designed: a huge word next to a small label; a thin line under a heavy headline.
- Photos and footage (prefer [ANNA'S OWN]) work as full backgrounds (with "dim" and an overlay under the words) or as framed images beside text.
- Calm, purposeful motion: reveal in reading order with staggered "at" times (0.2-2.5 s). At most two eye-catching motions per scene.
- Short words: at most ~18 words a scene. Light text on dark/photos, dark text on light.
- Statistics only in a "counter", with the exact stats-library value.
- Usually finish with a scene that has a button (the call to action), then the outro.
- If Anna's notes, her feedback, the batch theme or INSPIRATION describe a look, follow it closely: that's how her taste shapes the design.
Two contrasting example scenes:
{"type":"layout","duration":4.5,"transition":"slide-up","bg":{"kind":"color","color":"cream"},"elements":[{"kind":"shape","shape":"block","color":"accent","box":{"x":0,"y":0,"w":3,"h":55},"anim":"draw"},{"kind":"text","text":"Things nobody tells you","font":"label","size":"xs","color":"accent","box":{"x":8,"y":4,"w":90},"anim":"fade"},{"kind":"text","text":"Chemistry is a feeling. Compatibility is a decision.","font":"serif","size":"xl","highlight":"decision","mark":"marker","box":{"x":8,"y":11,"w":88},"anim":"lines","at":0.4},{"kind":"image","file":"<photo>","shape":"arch","box":{"x":52,"y":54,"w":44,"h":40},"at":1.3}]}
{"type":"layout","duration":4,"transition":"iris","bg":{"kind":"clip","file":"<footage>","dim":0.5,"overlay":"fade-bottom"},"elements":[{"kind":"text","text":"Date idea","font":"hand","size":"l","color":"peach","box":{"x":0,"y":62,"w":100},"anim":"fade"},{"kind":"text","text":"Order for each other at dinner","font":"heavy","size":"l","box":{"x":0,"y":70,"w":100},"anim":"words","at":0.5}]}`;

const libraryBlock = () => `TEMPLATES (use only these ids; fill every prop; respect the character limits)
${JSON.stringify(library.templates.filter((t) => !t.retired), null, 1)}

${SCENE_TYPES}

${DESIGN_GUIDE}

FOOTAGE LIBRARY (moving video backgrounds; use only these file names in "clip")
${library.videos.map((v) => `- ${v.file}: ${v.mine ? "[ANNA'S OWN] " : ""}${v.describes}${v.faces ? " (a face is visible)" : ""}`).join("\n")}

MUSIC LIBRARY (use only these file names in "music")
${library.music.map((m) => `- ${m.file}: "${m.title}", ${m.mood}`).join("\n")}

PHOTO LIBRARY (use only these file names)
${library.photos.map((p) => `- ${p.file} (${p.shape}): ${p.mine ? "[ANNA'S OWN] " : ""}${p.describes}${p.faces ? " (a face is visible)" : ""}`).join("\n")}

STATS LIBRARY (the only statistics you may use; copy value and source exactly)
${library.stats.map((s) => `- id ${s.id}: ${s.fact} | value "${s.value}" | unit "${s.unit}" | source "${s.source}"${s.chart ? ` | chart data: ${JSON.stringify(s.chart)}` : ""}`).join("\n")}`;

const ABOUT = `You are the content studio for Sparked Connection, Anna Lewandowska's personal matchmaking agency in London (Instagram @sparked_connection).
Anna's audience: single professionals in London, mostly 30-55, who want something real. Her voice: warm, wise, gentle, never preachy, British English.
Her content pillars: inspirational quotes, relationship advice, self-love, the occasional statistic (always with the why behind it, linked to finding love), and occasional "seeking a partner for my client" posts. No hard selling.`;

const FEEL_BLOCK = `FEELS (the tone of voice of a post's words; the look stays on-brand whatever the feel)
${Object.entries(FEEL_GUIDE).map(([k, v]) => `- "${k}": ${v}`).join("\n")}`;

export const generatePrompt = ({ count, format, mix, topic, clientBrief, eventBrief, designs = [], feels = [], inspiration = null }) => {
  const testimonials = mix.includes("testimonial") ? testimonialBlock() : "";
  const ALL = getPillars();
  const pillars = mix.filter((m) => ALL[m]);
  const describe = (p) => (PILLARS[p] ? `${p} (${PILLARS[p]})` : `${p} (Anna's own topic: "${ALL[p]}". Pick whichever template suits it best)`);
  const formatRule =
    format === "images"
      ? "Use only image templates."
      : format === "reels"
        ? "Use only reel templates."
        : "Mix images and reels: roughly one reel for every two images (at least one reel if count >= 2).";
  return `${ABOUT}

${voiceBlock()}

${businessBlock()}

${styleBlock()}

${historyBlock()}

${libraryBlock()}

${PLATFORM_RULES}

${FEEL_BLOCK}

${designs.includes("free") ? FREE_GUIDE : ""}

${designs.includes("free") ? inspirationBlock(inspiration) : ""}

${testimonials}

${QUALITY}

TASK
Create exactly ${count} new post(s).
- Spread them across these pillars: ${pillars.map(describe).join(", ")}.
- ${formatRule}
${topic ? `- Theme for this batch: "${topic}". Tie posts to it naturally.` : ""}
${
  pillars.includes("client")
    ? clientBrief
      ? `- For the client pillar, make ONE client-seeking post using only these details from Anna (do not invent facts, keep it discreet, no names): """${clientBrief}"""`
      : ""
    : ""
}
${
  pillars.includes("event")
    ? eventBrief
      ? `- For the event pillar, make ONE "event-flyer" image post (and, if reels are allowed and count >= 2, you may add one story-reel inviting people, ending with a cta scene that gives the date). Use ONLY these details from Anna, copied exactly; never invent a date, time, venue, price or link: """${eventBrief}"""`
      : ""
    : ""
}
${testimonials ? `- For the testimonial pillar, make ONE "testimonial-card" post from the TESTIMONIALS list below (prefer the least used). Quote it exactly; set props.testimonialId.\n` : ""}- Carousels ("carousel" template) are the best format for saves: use one in most batches of 3 or more that include images, for advice, date ideas, signs, steps or myths.
- Statistics: only from the stats library. The "why" must be written as Anna's experience ("In my work, I see...") unless the stat itself proves it.
- Pick photos that match the mood. Avoid reusing the same photo across this batch where you can.
- Photos and footage marked [ANNA'S OWN] are her real life and work: they make posts feel personal, so use them wherever they genuinely fit (ideally at least one per batch). Never use one where a face is visible for a client-seeking post, and don't describe the people in them as clients.
- Reels: always use the story-reel template and follow the REEL VARIETY RULES.
${feels.length ? `- Feel of each post, in order (post 1 is the first feel, and so on): ${feels.join(", ")}. Write every word of the post, scenes and captions, in that feel (see FEELS). Return the posts in this order.` : ""}
${designs.length ? `- Reel designs, in order (first reel uses the first, and so on): ${designs.join(", ")}. Write each reel for its design.` : ""}
- Do not set style props (tone, pace, look, sparkles); the studio adds those from her style.
- Original wording only. Do not quote famous people.

Reply with JSON only, no other text:
{"posts":[{"template":"<template id>","pillar":"<pillar>","props":{...},"platforms":["instagram","facebook","linkedin"],"captions":{"instagram":"...","facebook":"...","linkedin":"..."},"statId":"<id or null>","job":"save|share|comment|trust"}]}
Only include captions for the platforms you chose.`;
};

export const revisePrompt = (post, note) => {
  const tpl = library.templates.find((t) => t.id === post.template);
  return `${ABOUT}

${voiceBlock()}

${libraryBlock()}

${PLATFORM_RULES}

${FEEL_BLOCK}

${post.props?.design === "free" ? FREE_GUIDE + "\n\n" + inspirationBlock() : ""}

${businessBlock()}

${styleBlock()}

${settingsMenu()}

THE POST ANNA WANTS CHANGED
Template: ${post.template}
Template details: ${JSON.stringify(tpl)}
Current props: ${JSON.stringify(post.props)}
Current platforms: ${JSON.stringify(post.platforms)}
Current captions: ${JSON.stringify(post.captions)}
Current feel (tone of voice): ${post.feel || "warm"}

ANNA'S NOTE: """${note}"""

TASK
Make the change she asked for. Keep everything she didn't mention.
To change how this post looks you may set props.pace (slow|calm|lively), props.tone (rose|peach|berry), props.design (${Object.keys(DESIGN_NAMES).join("|")}), props.sparkles (true|false) or props.music. You may switch to another template id only if her note asks for a different format (e.g. "make this a reel").
If this post is a reel using a retired template (quote-reel or calm-stat-reel), rebuild it as a story-reel with the same message, following the REEL VARIETY RULES.
Then decide if her note shows a lasting preference for future posts. Preferences that match a setting go in "changes" (e.g. "always too fast" -> pace slow). Other lasting preferences (wording, topics) go in "lesson". If it's only about this one post, changes is [] and lesson is null.

${QUALITY}

Reply with JSON only:
{"template":"<template id>","props":{...},"platforms":[...],"captions":{...},"feel":"<feel, only if she asks for a different one>","changes":[{"setting":"pace","to":"slow"}],"lesson":{"kind":"like|avoid","text":"<one short sentence>"} or null}`;
};

export const lessonPrompt = (post, reason) => `${ABOUT}

${voiceBlock()}

Anna rejected this post. Template: ${post.template}. Content: ${JSON.stringify(post.props)}.
Her reason: """${reason}"""

If her reason shows a lasting preference for future posts, write it as one short sentence. If it's only about this post, return null.
Reply with JSON only: {"lesson":{"kind":"like|avoid","text":"<one short sentence>"} or null}`;

/** Anna talks to the studio. Pull out what's worth remembering. */
export const talkPrompt = (said) => {
  const existing = getVoice().notes.map((n) => `- [${n.kind}] ${n.text}`).join("\n") || "- (nothing yet)";
  return `${ABOUT}

Anna has just spoken to her content studio (transcribed speech, so ignore filler words and small transcription mistakes).
What she said: """${said}"""

What the studio already knows about her:
${existing}

${settingsMenu()}

TASK
Pull out anything worth remembering for future posts, as short notes in her own spirit (one idea per note, max ~25 words, written in third person, e.g. "Prefers calm reels with real couples"):
- like: things she likes or wants more of
- avoid: things she'd rather avoid
- story: a story or experience from her work (anonymise clients: no names)
- opinion: a belief or opinion of hers about love, dating or relationships
- idea: a topic or post idea she wants covered
- rule: only if she clearly states something must always or never happen
Skip anything already known (unless it changes, in which case add the updated version). If she's just chatting, return no notes.
If she talks about how the videos look, sound or move (designs, colours, pace, footage, music, amount of text, openings, sound effects, sparkles), put that in "changes" using the settings above instead of a note.
Also write a short warm reply (1-2 sentences, British English) confirming what you'll do differently. Don't be gushing.

Reply with JSON only:
{"notes":[{"kind":"like|avoid|story|opinion|idea|rule","text":"..."}],"changes":[{"setting":"<setting>","to":"<value>"}],"reply":"..."}`;
};

/** Anna reacts to one post (thumbs and/or words). Turn it into settings for the NEXT posts. */
export const feedbackPrompt = (post, liked, said) => {
  const p = post.props || {};
  const music = library.music.find((m) => m.file === p.music);
  const existing = getVoice().notes.map((n) => `- [${n.kind}] ${n.text}`).join("\n") || "- (nothing yet)";
  const about = [
    `template ${post.template}`,
    post.template === "story-reel" && p.design ? `design ${p.design} (${DESIGN_NAMES[p.design]})` : "",
    post.feel ? `feel ${post.feel}` : "",
    p.tone ? `colour ${p.tone}` : "",
    p.pace ? `pace ${p.pace}` : "",
    music ? `music ${music.file} "${music.title}" (${music.mood})` : "",
    Array.isArray(p.scenes) ? `${p.scenes.filter((s) => s.clip).length} of ${p.scenes.length} scenes have footage` : "",
    p.sparkles === false ? "sparkles off" : "",
    p.sfx === false ? "sound effects off" : "",
  ].filter(Boolean).join(", ");
  return `${ABOUT}

Anna is reacting to one of her ${post.kind === "reel" ? "reels" : "posts"}, so the studio can make the NEXT ones more to her taste. Nothing about this post changes.
This post: ${about}.
Its content: ${JSON.stringify(p).slice(0, 2500)}
Her reaction: ${liked === true ? "thumbs up, she liked it" : liked === false ? "thumbs down, she didn't like it" : "no thumbs"}
What she said (transcribed speech, ignore filler and small mistakes): """${said}"""

${settingsMenu()}

What the studio already knows about her:
${existing}

TASK
1. Turn what she said into setting changes. Only change what her words clearly point to; "this", "it" and "that" mean this post's design, colour, music and so on. Examples: "a bit fast" -> pace one step slower; "love the magazine look" -> design.editorial more; "the music is annoying" -> that track less (never if she says never); "dark footage feels gloomy" -> footage less; "too much text" -> words fewer.
2. Anything else that matters for future posts (wording, topics, things to never say) becomes a short note in third person: like | avoid | rule (rule only if she says always or never). Skip anything already known.
3. Write a short warm reply (one sentence, British English) saying what you'll do differently. Not gushing.
If her words are only about this one post's text, make no changes and no notes, and say you'll keep it in mind.

Reply with JSON only:
{"changes":[{"setting":"<setting>","to":"<value>"}],"notes":[{"kind":"like|avoid|rule","text":"..."}],"reply":"..."}`;
};

/** Search phrases for Instagram's licensed music library that suit one reel. */
export const musicSearchPrompt = (post) => {
  const p = post.props || {};
  const words = (Array.isArray(p.scenes) ? p.scenes : [])
    .map((s) => [s.text, s.accent, s.title, s.top, s.bottom, s.caption].filter(Boolean).join(" "))
    .filter(Boolean)
    .join(" / ");
  const studio = library.music.find((m) => m.file === p.music);
  return `${ABOUT}

Anna wants licensed Instagram music for this reel. Suggest search phrases for Instagram's music library.
The reel: ${words || "(no text)"}
Its feel: ${post.feel || "warm"}. Design: ${p.design || "bold"}. Pace: ${p.pace || "calm"}.${studio ? ` The studio track it uses now feels ${studio.mood}.` : ""}
Caption: ${String(post.captions?.instagram || "").slice(0, 300)}

Give 4 different search phrases of 1-3 words each that would find music matching the mood: genres, moods or instruments (e.g. "romantic piano", "soft acoustic", "hopeful indie"). Calm and tasteful; nothing aggressive. No song titles or artist names.
Reply with JSON only: {"queries":["...","...","...","..."]}`;
};

/** Tidy Voice of Anna: merge duplicates and outdated notes into a clear, shorter set. */
export const tidyPrompt = (notes) => `You look after the notes a content studio keeps about Anna Lewandowska (London matchmaker), collected from what she has said over time.
Make the set shorter and clearer WITHOUT losing anything she meant:
- Merge notes that say the same thing into one note (keep her strongest wording).
- If two notes disagree, keep the NEWER one (notes are listed oldest first, with dates).
- Keep every "rule" note's meaning exactly; you may only merge exact duplicates of rules.
- Keep every story and opinion unless it is an exact duplicate: they are her material.
- Drop nothing else. Never invent anything.
- Each note: one idea, max ~25 words, third person.

NOTES (id | kind | date | text):
${notes.map((n) => `${n.id} | ${n.kind} | ${String(n.at).slice(0, 10)} | ${n.text}`).join("\n")}

Reply with JSON only:
{"notes":[{"kind":"like|avoid|story|opinion|idea|rule","text":"...","from":["<ids it replaces>"]}],"summary":"one short sentence for Anna saying what you tidied"}
Every original id must appear in exactly one "from" list.`;
