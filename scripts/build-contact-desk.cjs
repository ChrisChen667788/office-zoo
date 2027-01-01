// Local review only. No soundtrack or translated captions in this bundle.
const fs = require("node:fs"),
  path = require("node:path"),
  { spawnSync } = require("node:child_process"),
  { createHash } = require("node:crypto");
const out = process.argv[2];
if (!out || fs.existsSync(out)) throw Error("Choose a new folder");
require("tsx/cjs");
const { contactSheet } = require("../packages/server/src/review/contact.ts");
const { readAsset } = require("../packages/server/src/review/stageApproval.ts");
const root = path.resolve(__dirname, "../packages/client/src/first-show");
const sheet = contactSheet();
const { outputFiles } = require("esbuild").buildSync({
  entryPoints: [path.join(root, "contactDesk.tsx")],
  write: false,
  bundle: true,
  minify: true,
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  define: {
    "process.env.NODE_ENV": '"production"',
    SOURCE_SHEET: JSON.stringify(sheet),
  },
  outfile: "desk.js",
});
const tmp = fs.mkdtempSync(path.resolve(out) + ".build-");
try {
  for (const file of outputFiles)
    fs.writeFileSync(path.join(tmp, path.basename(file.path)), file.contents, {
      flag: "wx",
    });
  for (const clip of sheet.clips) {
    const input = readAsset(clip.name + ".mp4");
    if (createHash("sha256").update(input).digest("hex") !== clip.video)
      throw Error("stale");
    const result = spawnSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-protocol_whitelist",
        "pipe",
        "-i",
        "pipe:0",
        "-map",
        "0:v:0",
        "-an",
        "-vf",
        "scale=640:-2",
        "-fps_mode",
        "passthrough",
        "-q:v",
        "3",
        "-start_number",
        "0",
        clip.name + "-%d.jpg",
      ],
      { cwd: tmp, input, timeout: 30000 },
    );
    if (
      result.status !== 0 ||
      result.stderr.length ||
      fs.readdirSync(tmp).filter((f) => f.startsWith(clip.name + "-"))
        .length !== clip.framesUs.length
    )
      throw Error("Cannot decode " + clip.name);
  }
  const html = fs
    .readFileSync(path.join(root, "dialogueDesk.html"), "utf8")
    .replace("media-src blob:", "img-src 'self'")
    .replace("对白工作台", "逐帧对音");
  fs.writeFileSync(path.join(tmp, "index.html"), html, { flag: "wx" });
  if (fs.existsSync(out)) throw Error("Occupied");
  fs.renameSync(tmp, out);
} finally {
  if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true });
}
