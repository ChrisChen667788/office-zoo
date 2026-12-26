import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../gameStore';
const state = useGameStore.getState;
const a = state().actions;
const delta = { gameId:'desk', playerId:'a', round:2, text:'前天', seq:1 };
beforeEach(() => {
  a.reset();
  a.setGameId('desk');
  a.updateState({phase:'discussion',round:2,players:[{id:'a'}, {id:'b'}]});
});
describe('first speech preview', () => {
  it('repairs packet loss with a snapshot, rejects old and cross-speaker packets', () => {
    a.previewSpeech(delta);
    a.previewSpeech({...delta,seq:3,text:'前天晚上'});
    a.previewSpeech({...delta,seq:2});
    a.previewSpeech({...delta,seq:4,playerId:'b'});
    expect(state().preview?.text).toBe('前天晚上');
    expect(state().speechHistory).toEqual([]);
    a.addSpeech({playerId:'a',playerName:'一号',text:'昨天晚上'});
    a.previewSpeech({...delta,seq:6});
    expect(state().preview).toBeNull();
    expect(state().speechHistory.map(x=>x.text)).toEqual(['昨天晚上']);
  });
  it.each([{round:1},{round:3},{gameId:'other'},{playerId:'missing'},{seq:0},{seq:NaN},{text:'a'.repeat(421)}])
    ('drops %j', tweak => {
      a.previewSpeech({...delta, ...tweak});
      expect(state().preview).toBeNull();
    });
  it('disconnect and phase changes discard partials, next round can start', () => {
    a.previewSpeech(delta); a.closePreview(); a.previewSpeech({...delta,seq:4});
    expect(state().preview).toBeNull();
    a.updateState({phase:'discussion',round:3,players:[{id:'a'}]});
    a.previewSpeech({...delta,round:3});
    expect(state().preview?.text).toBe(delta.text);
    a.updateState({phase:'voting',round:3,players:[{id:'a'}]});
    expect(state().preview).toBeNull();
  });
});
