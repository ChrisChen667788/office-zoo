import { describe, it, expect } from 'vitest';
import { readVote, readPlay, readScore } from '../modelOutput';
const candidates = [{id:'player_0'}, {id:'player_1'}];
const vote = (s: string) => readVote(s, 'player_0', candidates);
const play = () => ({
  acts: Array.from({ length:5 }, (_, i) => ({ index:i+1, title:'周会',
    beats:[{speakerUserId:'a', speakerLabel:'编剧', line:'散会吧。'}],
    realLifePrompt: { targetUserId: 'a', prompt: '什么时候？' } })),
  recap:{headline:'下班',closer:'走。',awards:[{userId:'a',label:'全勤',line:'都在。'}]},
});
const scores = {legalKnowledge:75, negotiationSkill:83, emotionalControl:70, evidenceAwareness:45};
const score = {scores, isOver:false, outcome:null};
describe('typed model boundaries', () => {
  it.each(['player_0','player_9','player_1 or player_0','{"vote":"player_1","alt":"skip"}',''])('reject %s', s => expect(vote(s)).toBeNull());
  it('accepts the existing format and a single typed choice', () => {
    expect(vote(' player_1 ')).toBe('player_1');
    expect(vote('{"vote":"skip"}')).toBe('skip');
  });
  it('checks each actor, prompt, award and act position', () => {
    const read = (obj: unknown) => readPlay(JSON.stringify(obj), ['a']);
    expect(read(play())).toEqual(play());
    const p = play(); p.acts[0].beats[0].speakerUserId='b'; expect(read(p)).toBeNull();
    p.acts[0].beats[0].speakerUserId='narrator'; expect(read(p)).not.toBeNull();
    p.acts[1].index=1; expect(read(p)).toBeNull();
    const x=play();x.acts[1].realLifePrompt.targetUserId='b';expect(read(x)).toBeNull();
    const y=play();y.recap.awards[0].userId='b';expect(read(y)).toBeNull();
    expect(read({...play(),recap:{}})).toBeNull();
  });
  it('accepts a fenced score as a single value', () => {
    expect(readScore('```json\n'+JSON.stringify(score)+'\n```')).toEqual(score);
  });
  it.each([{isOver:'false'}, {isOver:true}, {scores:{...scores,legalKnowledge:101}},
    {scores:{...scores,emotionalControl:'ten'}}, {isOver:true,outcome:{compensationMonths:-2,maxPossible:3,summary:'错'}}])
    ('rejects the entire malformed update %j', override => expect(readScore(JSON.stringify({...score,...override}))).toBeNull());
});
