import { readFileSync } from 'node:fs';
import ts from 'typescript';

// No paths, external URLs or respondent input may be interpolated in this file.
export function visualDocument(load = (path: string) => readFileSync(new URL(path, import.meta.url))) {
  const asset = (path: string, kind: 'jpeg' | 'webp') => {
    try {
      const b = load(path);
      const ok = kind === 'jpeg' ? b.readUInt16BE(0) === 0xffd8 : b.toString('ascii', 8, 12) === 'WEBP';
      return ok ? 'data:image/' + kind + ';base64,' + b.toString('base64') : '';
    } catch {
      return '';
    }
  };
  const portraits = ['grinder', 'deck-wizard', 'sh-yuppie'].map((id) =>
    asset('../../assets-pack/archetype-portraits/' + id + '.png', 'jpeg'),
  );
  const office = asset('../../../client/public/night-office.webp', 'webp');
  const js = ts.transpileModule(load('visual.ts').toString(), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  }).outputText;
  return load('visual.html')
    .toString()
    .replace('/*office*/', () => (office ? '--office:url(' + office + ');' : '--office:none;'))
    .replace('<!--portraits-->', () => JSON.stringify(portraits))
    .replace('/*app*/', () => js);
}
