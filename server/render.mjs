import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { MEDIA, PUBLIC, ROOT } from "./paths.mjs";

let serveUrlPromise = null;

// WebGL is needed for the footage colour grade (@remotion/effects).
const chromiumOptions = { gl: "angle" };

/** Bundle the Remotion templates once per app start. */
const getServeUrl = () => {
  if (!serveUrlPromise) {
    serveUrlPromise = bundle({
      entryPoint: path.join(ROOT, "remotion", "index.ts"),
      publicDir: PUBLIC,
    }).catch((e) => {
      serveUrlPromise = null;
      throw e;
    });
  }
  return serveUrlPromise;
};

export const warmUp = () => getServeUrl().catch(() => {});

/** Her media library changed: the next render rebuilds the bundle so the new files are included. */
export const refreshBundle = () => {
  serveUrlPromise = null;
};

/**
 * Render one post. Returns { file, thumb } relative to the media folder.
 * Images: PNG (thumb = same file). Reels: MP4 plus a JPEG poster.
 */
export const renderPost = async (post, onProgress = () => {}, extra = {}) => {
  const serveUrl = await getServeUrl();
  const inputProps = { ...post.props, ...extra };
  const composition = await selectComposition({ serveUrl, id: post.template, inputProps });
  const base = `${post.id}-v${post.version}`;

  // Carousels: one image per slide (cover, the points, then the save/share slide).
  if (post.template === "carousel") {
    const n = (Array.isArray(post.props.items) ? post.props.items.length : 0) + 2;
    const files = [];
    for (let page = 0; page < n; page++) {
      const file = `${base}-p${page + 1}.png`;
      // the design reads the composition's own props, so the slide number goes in there too
      const props = { ...inputProps, page };
      await renderStill({ composition: { ...composition, props }, serveUrl, inputProps: props, chromiumOptions, output: path.join(MEDIA, file), imageFormat: "png" });
      files.push(file);
      onProgress((page + 1) / n);
    }
    return { file: files[0], thumb: files[0], files };
  }

  if (composition.durationInFrames <= 1) {
    const file = `${base}.png`;
    await renderStill({ composition, serveUrl, inputProps, chromiumOptions, output: path.join(MEDIA, file), imageFormat: "png" });
    return { file, thumb: file };
  }

  const file = `${base}.mp4`;
  await renderMedia({
    composition,
    serveUrl,
    inputProps,
    chromiumOptions,
    codec: "h264",
    crf: 18,
    outputLocation: path.join(MEDIA, file),
    onProgress: ({ progress }) => onProgress(progress),
  });
  const thumb = `${base}.jpg`;
  // A frame near the end, once the takeaway and handle are on screen (before any fade-out).
  // Story reels: the opening scene once its words are in, so each thumbnail shows that reel's own hook.
  // Older reels: near the end, once the takeaway is on screen.
  const posterFrame =
    post.template === "story-reel" ? Math.min(composition.durationInFrames - 1, 105) : Math.max(0, composition.durationInFrames - 45);
  await renderStill({
    composition,
    serveUrl,
    inputProps,
    chromiumOptions,
    frame: posterFrame,
    output: path.join(MEDIA, thumb),
    imageFormat: "jpeg",
    jpegQuality: 85,
  });
  return { file, thumb };
};

export const removeMedia = (media) => {
  for (const f of new Set([media?.file, media?.thumb, ...(media?.files || []), media?.file?.endsWith(".mp4") ? media.file.replace(/\.mp4$/, "-silent.mp4") : null])) {
    if (!f) continue;
    try {
      fs.unlinkSync(path.join(MEDIA, f));
    } catch {
      /* already gone */
    }
  }
};
