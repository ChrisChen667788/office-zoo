const { build } = require('esbuild'),
  fs = require('fs'),
  path = require('path');
const cwd = path.resolve(__dirname, '..'),
  root = process.argv[2];
if (!root) throw Error('node scripts/build-preview.cjs <new-directory>');
const base = path.join(cwd, 'packages/client/src/first-show');
build({
  absWorkingDir: cwd,
  stdin: {
    contents: `import {createRoot} from 'react-dom/client';
 import FirstShow from './FirstShow';
 createRoot(document.querySelector('main')).render(<FirstShow trial />)`,
    resolveDir: base,
    loader: 'tsx',
  },
  outfile: path.join(root, 'offline.js'),
  minify: true,
  jsx: 'automatic',
  bundle: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.VITE_OZ_STAGE_REVIEW': '"0"' },
  loader: { '.mp4': 'dataurl', '.mp3': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' },
  plugins: [
    {
      name: 'offline-check',
      setup(b) {
        b.onResolve({ filter: /^\.\/localStage$/ }, () => ({
          path: path.join(base, 'reviewedStage.ts'),
        }));
        b.onResolve({ filter: /^\.\/recordings$/ }, () => ({ path: 'mute', namespace: 'demo' }));
        b.onLoad({ filter: /.*/, namespace: 'demo' }, () => ({
          contents: 'export const recording = () => "";',
        }));
        b.onResolve({ filter: /show\.mp3/ }, () => {
          throw Error('restricted track');
        });
      },
    },
  ],
  metafile: true,
})
  .then((res) => {
    const [js, css] = ['.js', '.css'].map(
      (ext) => res.outputFiles.find((x) => x.path.endsWith(ext)).text,
    );
    if (js.includes('Every day at six')) throw Error('caption bundled');
    if (Object.keys(res.metafile.inputs).some((x) => x.endsWith('.mp3')))
      throw Error('unexpected audio');
    fs.mkdirSync(root);
    fs.writeFileSync(
      path.join(root, 'offline-assets.json'),
      JSON.stringify(
        Object.keys(res.metafile.inputs).filter((k) => k.includes('/art/')),
        null,
        2,
      ),
    );
    fs.writeFileSync(
      path.join(root, 'play.html'),
      `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="dark"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data: blob:;media-src data: blob:;connect-src 'none'"><title>班味剧场 · 离线默读版</title><style>body{margin:0;background:#0a1014;font-family:system-ui}button{cursor:pointer;font:inherit}h1,h2,p{margin:0}svg{display:block}.oz-icon svg{width:23px;height:23px}.oz-sheet{color:white;margin:auto;padding:0}.oz-sheet::backdrop{background:#05080eab;backdrop-filter:blur(8px)}.oz-sheet header{display:flex;align-items:center;justify-content:space-between}${css}</style><main></main><script>${js.replace(/<\/script/gi, '<\\/script')}</script></html>`,
    );
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
