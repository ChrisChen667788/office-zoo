// node scripts/build-dialogue-desk.cjs <new-directory>. No recordings or granted tracks.
const fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, "../packages/client/src/first-show");
const out = process.argv[2];
if (!out) throw Error("Choose a new output directory");
const { outputFiles } = require("esbuild").buildSync({
  entryPoints: [path.join(root, "dialogueDesk.tsx")],
  write: false,
  bundle: true,
  minify: true,
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  outfile: "desk.js",
});
fs.mkdirSync(out);
for (const file of outputFiles)
  fs.writeFileSync(path.join(out, path.basename(file.path)), file.contents, {
    flag: "wx",
  });
fs.copyFileSync(
  path.join(root, "dialogueDesk.html"),
  path.join(out, "index.html"),
  fs.constants.COPYFILE_EXCL,
);
