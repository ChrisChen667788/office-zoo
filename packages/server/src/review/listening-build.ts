import { readFileSync } from 'node:fs';
import ts from 'typescript';
export function listeningPage() {
  const source = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
  const join =
    source('listening.ts') +
    '\n' +
    source('listening-view.ts').replace(/^import[^;]*from ['"]\.\/listening['"];?/, '');
  const js = ts.transpileModule(join, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  }).outputText;
  return source('listening.html').replace('/*listen*/', () => js);
}
