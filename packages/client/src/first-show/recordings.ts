// Cue IDs are stable across deals. Only load recordings present in this build.
// The stage master has a separate review and delivery boundary.
const files = import.meta.glob<string>(['./art/*.mp3', '!./art/show.mp3'], {
  eager: true, import: 'default', query: '?url',
});
export function recording(name?: string) {
  return name ? files['./art/' + name] || '' : '';
}
