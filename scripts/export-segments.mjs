import { copyFile, readdir } from "node:fs/promises";
import { join, sep } from "node:path";

// Next 16 can write nested segment payloads on Windows. The client uses
// dot-separated URLs, e.g. /wallet/__next.wallet.__PAGE__.txt.
const files = await readdir("out", { recursive: true, withFileTypes: true });
for (const file of files) {
  if (!file.isFile() || file.name !== "__PAGE__.txt") continue;
  const parts = file.parentPath.split(sep);
  const segment = parts.findIndex((part) => part.startsWith("__next."));
  if (segment < 0) continue;
  const filename = [...parts.slice(segment), file.name].join(".");
  await copyFile(
    join(file.parentPath, file.name),
    join(...parts.slice(0, segment), filename),
  );
}
