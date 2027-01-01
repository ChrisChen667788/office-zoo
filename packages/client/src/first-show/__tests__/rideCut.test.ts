import { expect, it } from 'vitest';
import { boarding, receipt, reply, rideNext, story, ticketNote } from '../story';
import { captions, insertAt, lastBenchFrame, performanceAt } from '../performance';
import lines from '../show';

it('uses a single master clock at all boundaries including reverse seeks', () => {
  expect(lastBenchFrame).toBeGreaterThan(95 / 24);
  expect(lastBenchFrame).toBeLessThan(4);
  for (const t of [142.5635, 136.4475, 140.4475, 142.5634, 140.4474, 136.4474, 141, 142.5635]) {
    expect(insertAt(t, true)?.name).toBe(t >= 136.4475 && t < 142.5635 ? 'bench' : undefined);
    expect(insertAt(t)?.name).toBe(t >= 136.4475 && t < 140.4475 ? 'bench' : undefined);
  }
  for (let i = 0; i < 18000; ++i) {
    const t = i / 100;
    if ((t < 140.4475 || t >= 142.5635) && insertAt(t,true) !== insertAt(t)) throw Error(String(t));
  }
  expect(captions).toHaveLength(69);
  for (const c of captions) {
    expect(performanceAt(c.at).text).toBe(c.text);
    expect(performanceAt(c.at).speaking).toBe(true);
  }
  for (const [index, cue] of lines.entries()) {
    expect(captions.filter(c => c.index === index).map(c => c.text).join('')).toBe(cue.text);
  }
});

it('only changes withdrawal facts and never treats an uncounted passenger as zero', () => {
  let count = 0, changed = 0;
  function visit(page: string, state: typeof boarding) {
    const control = receipt(page, state);
    const trial = receipt(page, state, true);
    if (page === 'wait') {
      expect(trial[0]).toBe(control[0]);
      expect(trial.slice(2)).toEqual(control.slice(2));
      expect(trial[1]).toContain(state.counted ? '前门上车 1 人' : '未核实');
      expect(trial[1]).toContain('下车 0 人');
      expect(trial[1]).not.toContain('上车 0');
      expect(reply(page,state)).toBe(state.counted ? 16 : 11);
      expect(ticketNote(page,state)?.note).toContain(state.counted ? '前门' : '橡皮');
      changed++;
    } else expect(trial).toEqual(control);
    if (!story[page].choices.length) {
      count++;
      expect(rideNext(state,'exit')).toEqual(boarding);
      expect(rideNext(state,'quiet')).toEqual(boarding);
    }
    for (const [, next] of story[page].choices) visit(next,rideNext(state,next));
  }
  visit('seat',boarding);
  visit('seat',rideNext(boarding,'badge'));
  expect([count,changed]).toEqual([50,24]);
});

import { stageAction } from '../performance';
it('keeps prop cues on their own clock and never prints the ticket time early', () => {
  expect(stageAction(50.4)).toBeUndefined();
  expect(stageAction(50.409)).toContain('工牌');
  expect(stageAction(53.1131)).not.toContain('18:04');
  expect(stageAction(53.1132)).toContain('18:04');
  expect(stageAction(79.4)).toContain('举');
  expect(stageAction(142.5634)).toContain('书包');
  expect(stageAction(142.5635)).toBeUndefined();
  expect(stageAction(166.5644)).toBeUndefined();
  expect(stageAction(166.5645)).toContain('电梯');
  expect(stageAction(180)).toBeUndefined();
  expect(stageAction(NaN)).toBeUndefined();
});

import { rideEvidence } from '../story';
it('never invents a witness for an unseen boarding or issues a receipt for silence', () => {
  const counted = rideNext(boarding,'count');
  expect(rideEvidence('keep',boarding)).toBeUndefined();
  expect(rideEvidence('signed',counted)).toBeUndefined();
  for(const page of ['quiet','exit','split','seat']) {
    expect(rideEvidence(page,counted)).toBeUndefined();
    expect(rideEvidence(page,boarding)).toBeUndefined();
  }
  expect(rideEvidence('wait',boarding)?.finding).toContain('未核实');
  expect(rideEvidence('wait',counted)?.finding).toContain('一竖');
});
