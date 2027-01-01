import type { Plugin } from 'vite';

const stub = '\0office-zoo:first-show-off';
// Rollup tree-shakes the lazy route but Vite can emit its imported assets
// earlier in the build. Stop that one edge before loading any rehearsal code.
export function gateStage(env: Record<string, string>): Plugin {
  const enabled = env.VITE_OZ_FIRST_SHOW === '1';
  const reviewed = env.VITE_OZ_STAGE_REVIEW === '1';
  return {
    name: 'office-zoo:stage-boundary',
    apply: 'build',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!enabled && source === './first-show/FirstShow' && importer?.endsWith('/src/App.tsx'))
        return stub;
    },
    load(id) {
      if (id === stub) return 'export default function Disabled() { return null }';
    },
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'asset') {
          for (const origin of file.originalFileNames) {
            const path = origin.replaceAll('\\', '/');
            if (!path.includes('first-show/art/')) continue;
            if (!enabled || (reviewed && path.endsWith('/show.mp3')))
              this.error('Unexpected rehearsal asset in this build: ' + file.fileName);
          }
        } else if (
          !enabled &&
          Object.keys(file.modules).some((id) => id.includes('/src/first-show/'))
        ) {
          this.error('First show must stay out of the default bundle');
        }
      }
    },
  };
}
