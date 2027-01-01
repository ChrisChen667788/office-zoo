// Only for the original standalone, offline rehearsal build.
const master = import.meta.glob<string>('./art/show.mp3', {eager:true, import:'default', query:'?url'});
export const audioShow = master['./art/show.mp3'] || '';
export { english as localWords } from './translation';
