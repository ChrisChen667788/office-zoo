// Local editorial copy. Bundle neither recordings nor playback credentials.
const fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(__dirname, '../packages/client/src/first-show');
const out = process.argv[2];
if (!out) throw Error('node scripts/build-ride-map.cjs <new-directory>');
const takes = Array.from({ length: 17 }, (_, n) => n).filter((n) => {
  const src = path.join(root, 'art', 'zhou-' + n + '.mp3');
  if (!fs.existsSync(src) || !fs.lstatSync(src).isFile()) return false;
  const bytes = fs.readFileSync(src);
  return (
    bytes.length >= 128 &&
    (bytes.subarray(0, 3).toString() === 'ID3' || (bytes[0] === 255 && (bytes[1] & 224) === 224))
  );
});
const { outputFiles } = require('esbuild').buildSync({
  entryPoints: [path.join(root, 'rideMap.ts')],
  write: false,
  bundle: true,
  minify: true,
  platform: 'browser',
  target: 'es2022',
  define: { TAKES: JSON.stringify(takes) },
});
fs.mkdirSync(out);
fs.writeFileSync(path.join(out, 'route.js'), outputFiles[0].contents, { flag: 'wx' });
fs.copyFileSync(path.join(root, 'art', 'night.png'), path.join(out, 'night.png'), fs.constants.COPYFILE_EXCL);
fs.copyFileSync(path.join(root, 'rideMap.html'), path.join(out, 'index.html'), fs.constants.COPYFILE_EXCL);
