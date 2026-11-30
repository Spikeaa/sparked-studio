// Renders the app icon to app/img/icon.png and wraps it as app/img/icon.ico (an .ico can hold a PNG directly).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serveUrl = await bundle({ entryPoint: path.join(ROOT, "remotion", "index.ts"), publicDir: path.join(ROOT, "public") });
const composition = await selectComposition({ serveUrl, id: "app-icon", inputProps: {} });
const png = path.join(ROOT, "app", "img", "icon.png");
await renderStill({ composition, serveUrl, output: png, imageFormat: "png" });
const data = fs.readFileSync(png);
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); // icon, 1 image
head.writeUInt8(0, 6); head.writeUInt8(0, 7); // 0 = 256 px
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
head.writeUInt32LE(data.length, 14); head.writeUInt32LE(22, 18);
fs.writeFileSync(path.join(ROOT, "app", "img", "icon.ico"), Buffer.concat([head, data]));
console.log("icon written");
