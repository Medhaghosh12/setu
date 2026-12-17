import { mkdir, readdir, stat } from "node:fs/promises";
import sharp from "sharp";

const dir = "public/art";
await mkdir(dir + "/web", { recursive: true });
for (const file of await readdir(dir)) {
  if (!file.endsWith(".png")) continue;
  const source = dir + "/" + file;
  for (const width of [640, 1344]) {
    const out = dir + "/web/" + file.slice(0, -4) + "-" + width + ".webp";
    const existing = await stat(out).catch(() => null);
    if (existing && existing.mtimeMs >= (await stat(source)).mtimeMs) continue;
    await sharp(source)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 88 })
      .toFile(out);
  }
}
