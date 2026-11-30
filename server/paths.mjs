import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DATA = path.join(ROOT, "data");
export const MEDIA = path.join(DATA, "media");
export const LIBRARY = path.join(ROOT, "library");
export const PUBLIC = path.join(ROOT, "public");
export const APP = path.join(ROOT, "app");
