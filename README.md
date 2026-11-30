# Sparked Studio

Anna's content studio. Pick how many posts you want, press Create, and review what comes back. Each post can be approved, changed or skipped. Approved posts go into a posting calendar.

Everything runs on this computer. Claude writes the posts using Anna's own Claude subscription, and Remotion turns them into images and reels.

## What it needs

- **The Claude desktop app, signed in to Anna's own Claude account (Pro or Max).** The studio uses the Claude Code program that comes with it, or any `claude` command on the PATH. The studio never sees or stores her Claude login.
- **Node.js 20.19 or newer.**
- **Git**, for Help & changes (every change is saved first so it can be put back).
- **Internet**, for Claude and the brand fonts.

## Install it (Windows)

1. Copy the folder to the computer, or `git clone` it from the private repository.
2. Double-click **`Install Sparked Studio.bat`**. It:
   - checks Node.js, Git and Claude
   - installs the studio's parts (a few minutes the first time)
   - downloads the video renderer (about 130 MB), so her first Create doesn't wait for it
   - adds a **Sparked Studio** icon to the desktop and Start menu
   - makes the studio start quietly with the computer
3. Open it from the desktop icon. It opens in its own window, without browser bars.

To install without starting with the computer, run `scripts\install.ps1` without `-Autostart`. `Start Sparked Studio.bat` opens it too.

**Behind the icon:**
- **`scripts/open-studio.vbs`** starts the studio if it isn't running, then opens Microsoft Edge in app mode at http://127.0.0.1:3210.
- **`scripts/launcher.mjs`** keeps it running. It restarts the studio after a change is applied or undone (exit code 75), and after a crash. After 5 crashes in 2 minutes it stops and writes the reason to `data/launcher.json`.
- **The log** is in `data/logs/studio.log`.

**Mac or Linux:** run `npm install` once, then `node scripts/launcher.mjs`, and open http://127.0.0.1:3210. There's no installer for these yet.

## Looking after itself

- **Help & changes.** Anna types or says what's broken, or what she'd like changed (`server/fixer.mjs`). The Claude signed in on her computer then changes the studio itself:
  1. **Snapshot:** the code is committed to git first.
  2. **Change:** Claude Code edits the studio's own files. It runs in this folder with file edits allowed and can run only `npm run check:quick` and `node --check`. It has no web access and no git, and her data is never touched.
  3. **Self-test:** the full self-test runs.
  4. **Keep or put back:** if the test passes, the change is committed and the app restarts with it. If it fails, `git reset --hard` puts the code back exactly.
  - The latest change can be undone from the page. History is kept in `data/changes.json`.
  - Uses her Claude plan. Tested: a small change applied in 46 s, then undone. A forced test failure was put back with nothing left over (create `data/force-selftest-fail` to try that path).
- **Self-test.** `npm run check` (or `check:quick`, without renders):
  - type-checks the designs and syntax-checks the server and app
  - starts a second copy of the app on a spare port, using a copy of the data
  - renders an image, a carousel slide and a frame of each reel design
- **Health banner.** Plain-English warnings with a one-line fix: Claude missing, low disk space, Zernio not connected, Git missing (`server/health.mjs`).
- **Backups.** Every day, `data/*.json` and her logo are copied to `data/backups/YYYY-MM-DD`; the last 14 days are kept. Finished files of posts skipped more than 30 days ago are removed to save space.

## How it works

| Part | Where |
|---|---|
| Dashboard | `app/` (plain HTML, CSS and JS) |
| Local server | `server/server.mjs`, on 127.0.0.1 only |
| Claude calls | `server/claude.mjs`: runs `claude -p` with no tools and returns JSON |
| Prompts | `server/prompts.mjs`: brand, taste, history, library, platform rules |
| Rendering | `server/render.mjs`: Remotion `renderStill` / `renderMedia` |
| Post designs | `remotion/stills.tsx` (images), `remotion/story.tsx` (reels), registered in `remotion/Root.tsx`. `remotion/reels.tsx` holds the shared motion pieces and the two older reel designs, kept so older posts still re-render |
| Reel storyboards | Claude builds each reel from 4–6 scenes: hook, title, quote, photo, list, split (myth/truth), rolling number, glowing columns, then-and-now, line chart, hearts, call to action, outro. Variety rules are in `server/prompts.mjs`; the safety checks are `cleanScenes` in `server/server.mjs` |
| Design list Claude chooses from | `library/templates.json` (ids must match `Root.tsx`) |
| Photos | `public/photos/` plus descriptions in `library/photos.json` |
| Footage | `public/videos/`: 20 Mixkit clips (Mixkit Free License: commercial social use, no attribution), cropped to 9:16, 14 s. Described in `library/videos.json`. Originals are in `footage-src/` (not in git, kept outside `public/` so the renderer doesn't copy them) |
| Music | `public/music/`: 10 Mixkit tracks (Mixkit Free License), described in `library/music.json` |
| Premium reel layer | `remotion/premium.tsx`: footage backgrounds, film grain and vignette, brand-colour light leaks, masked word reveals, hand-drawn marks (`@remotion/rough-notation`), polaroid and paper-card scenes, music bed |
| Reel designs | Each reel gets a whole design, so reels look different from each other, not just scene to scene: **Bold** (`remotion/bold.tsx`), **Notes & texts** (iPhone Notes and Messages, `remotion/designs/notes.tsx`), **Magazine** (printed editorial page, `remotion/designs/editorial.tsx`) and **Cinematic** (letterboxed film with subtitles, `remotion/designs/cinematic.tsx`). The server picks each reel's design from her style (see *My style* below), never the same design twice in a row, and tells Claude which design to write for. Anna can switch the design in the editor, or fix one on the Create page |
| Bold design | `remotion/bold.tsx`: the London mums reel look at a gentle pace. Heavy capitals with italic gradient accents, full-screen brand colours, word-by-word hook, slot-machine numbers, glowing columns, a then-and-now stamp, and a call-to-action pill |
| Music levels | Every track in `public/music` is measured and levelled to the same loudness, with silent intros skipped (`remotion/music-levels.json`). If you add a track, add a line for it there too, or it plays at 0.55 |
| Sound effects | Quiet cues on the beats (whoosh on scene changes, a soft click when a number lands, shutter on polaroids and stamps, page turn on cards, click on the button). Files in `public/sfx`, all CC0, credits in `library/sfx.json`. Pass `sfx: false` in a reel's props to turn them off |
| Cutting on the beat | Each track's tempo and beat positions are found by `server/beats.mjs` (onset detection, then autocorrelation, then a fine grid search, then an off-beat check) and saved in `remotion/music-beats.json`. New tracks are analysed when the app starts; run `node server/beats.mjs --force` to redo them all. `sceneLengths` in `remotion/story.tsx` nudges each scene (at most 12% shorter or 22% longer than its reading time) so the moment the next scene appears lands on a beat. A track whose beat isn't clear (`clarity` < 1.1) is left alone, and reels without music keep their normal timing |
| Doodles | Bold scenes can have a small hand-drawn animation (`remotion/doodles.tsx`): hearts, sparkle, arrow or rings. It draws itself slowly in a top corner and fades before the cut. Claude adds one or two per Bold reel; the server allows at most two, never on charts or the hook. Drawn in cream on berry backgrounds |
| Footage grade | Footage is graded in brand colours with `@remotion/effects` (softer saturation, peach light at the top fading to navy). Renders use WebGL (`gl: "angle"` in `server/render.mjs`) |
| Text fitting | Bold text sizes are measured with the real fonts (`@remotion/layout-utils`), and each reel waits for the fonts before drawing (`FontGate` in `remotion/bold.tsx`) |
| Verified stats | `library/stats.json`. Claude may only use stats from this file |
| Voice of Anna | `data/voice.json`: her notes (like, avoid, story, opinion, idea, rule) and recent conversations. Seeded from `library/taste.default.json` on first run |
| Saved posts, Voice of Anna, media | `data/` (not in git) |

### Making it her own

- **Style on the Create page:**
  - Accent colour: rose, peach or berry.
  - For reels: pace (slow, calm or lively), look (photos or navy) and sparkles (on or off).
- **Edit it myself** (in any post's preview): change every line of text, the points, the photos (up to 4 per reel, in order) and the style, then press *Save & update preview*. This re-renders straight away without asking Claude. Approved posts stay approved and keep their posting time.
- **Ask Claude to change:** write a note in plain English. Claude rewrites the post and learns from the note.
- **Her own content types:** type into "+ Add your own…" under *What to include*. Her types are saved (`data/db.json`, under `settings.customPillars`) and Claude writes for them like the built-in ones.

### Voice of Anna (how it learns)

- **Talking to it.** Anna presses the microphone, on the Create page or the Voice of Anna page, and just talks.
  - The browser turns her speech into text. This needs Chrome or Edge, and the audio goes to Google's or Microsoft's speech service.
  - Claude picks out her likes, things to avoid, stories, opinions, post ideas and firm rules, replies briefly, and saves each one as a note.
  - She can delete any note, or add one by hand.
- **Redo and skip notes.** Notes on Redo and Skip can be spoken too. Lasting preferences from them are added the same way.
- **What Claude reads before every batch:**
  - Voice of Anna, as guidance rather than strict rules. Her stories and opinions are used as material.
  - Her last approved and skipped posts.
  - Recent posts, so it doesn't repeat itself.
- **Writing quality.** Each batch also goes through a built-in editor pass: strongest hook, a clear job for each post (save, share, comment or trust), specific rather than generic, no clichés.

### My style (how her feedback shapes the next videos)

- **Feedback on any post.** Every post has "How do you feel about this one?": 👍 / 👎, plus a box she can type or speak into ("love the magazine look, but it's a bit fast").
  - Claude turns her words into setting changes and notes (`feedbackPrompt` in `server/prompts.mjs`).
  - She sees "Got it: Pace: slow · More Magazine…" and can undo any one with ×.
  - The post she reacted to stays as it is. Only the next posts change.
- **The settings** live in `data/style.json` and are managed by `server/style.mjs`:
  - How often each reel design, colour theme and music track is used. 0 means never, 1 is normal, 2 or more means more often.
  - Pace, footage, words on screen, how reels open, sound effects, sparkles, and how often to try something new.
- **Smaller signals.** A thumb with no words nudges that post's design, colour and music a little. Approving or skipping nudges them by half as much. Skip reasons and change requests are read the same way as feedback. Talking on the Voice of Anna page can change settings too.
- **How new posts use it.**
  - The server picks each reel's design and colour by her weights, never the same design twice in a row and spread across a batch. Now and then it picks any design she hasn't ruled out ("Try new things").
  - It sets pace, sound effects and sparkles, trims footage, and keeps the music she likes.
  - Claude gets her style in the prompt (`styleBlock`) for the things only the writing can follow: words, openings and footage.
- **The My style page** shows every setting in plain words, lets her change any of them, play the music, see what was learned and undo it, or start again.
- **Create page.** The form defaults to "My style". Anything she picks there applies to that batch only.

### Added after the 17 Nov call with Anna

- **Feel (tone of voice).** Warm, Witty, Funny, Contemplative or Uplifting, chosen on the Create page or left to My style.
  - Each post gets one feel, and Claude writes every word in it (`FEEL_GUIDE` in `server/style.mjs`).
  - The feel is saved on the post (`post.feel`), learned from her feedback like the other settings, and shown in the post's label.
- **Music on or off.** A per-batch choice on the Create page, a My style setting, and a per-reel switch in the editor (`withMusic`). With music off the reel gets `music: ""`, but sound effects stay.
- **Downloads.** Every finished post has "⬇ Download". Reels with music also have "⬇ Without sound", a silent copy (ffmpeg, `-an`) so she can add Instagram or TikTok music herself.
- **TikTok.** It's a platform alongside Instagram, Facebook and LinkedIn, with its own caption style and posting times.
- **Her logo.** Upload it on the My style page; it's stored in `data/`. Every render gets it as a data URL (`logo` input prop, `remotion/logo.tsx`), so no rebuild is needed.
  - It replaces the "Sparked Connection" type on every reel end card and in the footer of images, on a white card where the background is dark.
- **Events.** "An event I'm hosting" under *What to include*, with an "About your event" box. It makes an `event-flyer` image (`remotion/stills.tsx`) using only her details, and sometimes an invitation reel.
- **Colours in every design.** The chosen colour (`--acc`, `--acc2`, `--glow` from `toneVars` in `remotion/brand.ts`) now drives the Notes, Magazine and Cinematic accents too. The three colours are kept clearly apart: pink, orange-peach and deep berry.
- **Clearer buttons.** Reel designs show as picture cards (`app/img/design-*.jpg`). Colours have names, and Feel and design each show a one-line description.

### Adding things

- **A photo:** put it in `public/photos/` and add a line to `library/photos.json`.
- **A stat:** add it to `library/stats.json` with its source. Check the figure first.
- **A new design:**
  1. Build the component in `remotion/`.
  2. Register it in `Root.tsx`.
  3. Describe its props in `library/templates.json`.

  To preview designs, run `npm run remotion`.

## Settings (optional environment variables)

- `PORT`: default 3210
- `CLAUDE_PATH`: full path to `claude` if it isn't found automatically
- `CLAUDE_MODEL`: e.g. `sonnet`, to use a lighter model
- `OPEN=0`: don't open the browser on start

## Free layouts (the "Free" design)

Every scene of a Free reel is designed by Claude from building blocks rather than picked from a template. That's how her feedback, prompts and inspiration change the *look*, not just the words.

- **The language** (`FREE_GUIDE` in `server/prompts.mjs`). A scene is `{"type":"layout", bg, elements, duration, transition}`:
  - **Background:** a colour, gradient, photo or footage, covering the full frame, half of it, or a frame. Dimmed, with an optional overlay.
  - **Elements**, placed by percentage of the safe area:
    - text in 7 fonts, 6 sizes and 12 motions, with an optional highlight, marker or pill
    - shapes (glow, block, line, circle, frame, heart, arc, dots)
    - images (rect, round, circle, arch, polaroid)
    - a button, a counting number, the logo
  - **Transitions:** fade, slide, wipe, iris, clock.
- **Checking** (`cleanLayout` in `server/server.mjs`). Only known values get through, numbers are clamped, photos and footage must exist, and a scene with nothing to read is dropped.
- **Drawing** (`remotion/free.tsx`). The brand is locked whatever the description says:
  - brand colours and fonts only
  - everything inside the safe area
  - text measured with the real fonts and fitted to its box
  - unreadable colours switched to cream or navy
  - text blocks pushed apart so they never overlap
  - buttons on one line
  - calm motion that follows the pace
- **Scene length:** set from the description (at least its reading time) and nudged onto the beat like every other design. Ready-made scenes shown in Free are converted by `toLayout`.
- **Weighting:** Free starts on "More" in My style, because it's the most varied design. She can turn it down there like any design.

**Inspiration.** On My media she can upload "Inspiration (designs I like)": screenshots, or short videos (3 stills are taken from them).
- **What Claude makes of it:** a title, design notes and "moves to borrow" (`study` in `server/mine.mjs`). She can edit the notes.
- **How it's used:** the notes guide every Free reel (`inspirationBlock`). On the Create page, "Make it like" picks one example for a batch, which makes that batch's reels Free.
- **The rule:** borrow the style, never the words, logos or exact design, and always in her brand.

## Growing with her

- **My media.** On the My media page she drags in her own photos and videos (`server/mine.mjs`).
  - **Photos** are turned upright and resized to JPEG in the browser.
  - **Videos** are cut to 15 s from the start, with no sound and the short side at 1080 px, using the ffmpeg that comes with Remotion.
  - **Descriptions:** Claude looks at each one (with the Read tool on a copy of that single file) and writes a short description, noting whether a face is visible. She can edit the description.
  - **Where they live:** files are stored as `public/photos/mine-*.jpg` and `public/videos/mine-*.mp4` (not in git), listed in `data/mine.json`. They join the photo and footage libraries marked [ANNA'S OWN], and Claude prefers them where they fit. Photos with faces are never used for client posts.
  - When her library changes, the next render rebuilds the Remotion bundle so the new files are included.
- **My business.** Her about text, services and prices, links, partnerships, upcoming events and real testimonials (`server/business.mjs`, `data/business.json`).
  - These facts go into every prompt, with an instruction never to invent others.
  - Her events appear as one-click chips in the Create page's event box.
- **Testimonial posts.** The `testimonial-card` design, built only from her saved testimonials.
  - The server checks the quote against the real one: it must match exactly, and may only be shortened with "…". Posts that don't match are dropped.
  - "Who" is always taken from her entry, and each testimonial's use is counted so they rotate.
- **Carousels.** The `carousel` design: a cover, 2–6 slides with one idea each, and a save/share slide.
  - Rendered as one PNG per slide (`media.files`). The post window has a slide viewer and "Download all slides".
  - Sent to Zernio as one post with every slide: an Instagram carousel, multi-image posts on Facebook and LinkedIn, and a TikTok photo post.
- **Long memory.** Claude sees a one-line summary of up to the last 300 posts (reels included, by their on-screen words) and is told never to repeat them.
- **Voice of Anna tidy-up.**
  - **What it does:** merges notes that say the same thing, and keeps the newest when she has changed her mind.
  - **When:** automatically once a week once there are 40+ notes, or with "Tidy my notes now".
  - **Safety:** a tidy that would lose any note or rule is refused. The previous set is kept for "Undo tidy-up".
- **Sturdier Claude replies.** If Claude's reply isn't valid JSON, it's asked once to repair it, so the batch doesn't fail.

## Auto-posting (Zernio)

- **How it works.** When a post is approved and has a posting time, the studio hands it to Zernio straight away (`server/zernio.mjs`). It uploads the video or image, then creates the post with each platform's caption and the calendar time in this computer's time zone. Zernio publishes it at that time, even if this computer is off.
- **Re-sending and taking back.**
  - A post is sent again whenever its time, captions, platforms or design change.
  - It's taken back from Zernio if it's moved back to review or deleted.
  - A post that has gone out is never sent twice.
  - A time that has already passed is refused outside test mode, because Zernio would publish it immediately.
- **Status.** Every 3 minutes, and when the app starts, the studio asks Zernio how each post is doing. Each approved post shows Scheduled, Posted (with links) or Not posted (with the reason and "Try again").
- **Modes (Settings page).**
  - **Test:** the default. Nothing leaves the computer; sends are logged in `data/zernio-test-log.json`.
  - **Drafts:** real Zernio, saved as drafts. For the first real check.
  - **Live:** real posting.

  The API key and chosen accounts are stored in `data/zernio.json`, on this computer only.
- **Per platform.**
  - **Instagram:** a video goes out as a Reel and is shared to the grid.
  - **Facebook:** a video of 60 s or less is a Reel.
  - **TikTok:** public, comments on, duet and stitch off, and the required preview/consent flags. Approving in the studio is the preview. Images go to TikTok as photo posts.
  - **LinkedIn:** posts to the account's default page or profile.

### Instagram music

- **Picking a track.** Every reel's window has "🎵 Instagram music". Choosing it does three things:
  - Claude suggests 4 searches that suit the reel (`musicSearchPrompt` in `server/prompts.mjs`), and the first one runs.
  - Anna can search for anything, or press **Trending**.
  - Each track has a ▶ preview (Zernio's `downloadUrl`). **Use** saves it on the post as `post.igMusic`.
- **When it posts.** The Instagram entry gets `platformSpecificData.audioConfiguration` (`audioId`, `audioVolume` 100), and Instagram adds the licensed track at publish time. The studio's preview doesn't include that track.
  - If the reel has studio music, the reel's own sound is muted on Instagram (`videoVolume` 0), so the two don't clash. A reel with no music keeps its sound effects.
  - Facebook, LinkedIn and TikTok keep the studio version.
- **Search** is `GET /v1/accounts/{instagramAccountId}/instagram/audio?audioType=music&q=`, with up to ~30 results and no paging. It needs a Zernio key and an Instagram account connected with **Facebook login**; Instagram-login accounts get a plain-English "reconnect with Facebook" message.
- **Without a key** (test mode), the picker shows sample tracks from the studio library so it can be tried. Sample tracks are never sent.
- **If Instagram withdraws a track** before the post goes out, Zernio fails the post and the studio shows "Not posted" with the reason.

## Not built yet

- Choosing a specific LinkedIn company page or Facebook Page (Zernio supports `organizationUrn` and `pageId`). For now it uses each account's default.
- The Performance page.
