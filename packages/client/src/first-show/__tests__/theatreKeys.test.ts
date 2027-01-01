// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import FirstShow from '../FirstShow';

// These controls exercise a licensed local track. Use a fixture URL without
// shipping that recording. check-preview.cjs exercises the offline reader.
vi.mock('../localStage', async () => ({
  audioShow: '/test/voice.mp3',
  localWords: (await import('../translation')).english,
}));

let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([]);
  vi.stubGlobal('ResizeObserver', undefined);
  document.body.replaceChildren(document.createElement('div'));
  root = createRoot(document.body.firstElementChild!);
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
function render(start: string) {
  history.replaceState(null, '', '?view=reader&start=' + start + '&seed=11');
  act(() => root.render(createElement(FirstShow, { trial: true })));
}
function button(text: string) {
  const el = Array.from(document.querySelectorAll('button')).find((x) => x.textContent?.trim() === text);
  if (!el) throw Error('Missing ' + text);
  return el;
}
function press(key: string) {
  act(() => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }),
    );
  });
}
it('opens on the active cue, navigates both boundaries and returns before concealing', () => {
  render('stage');
  const trigger = button('逐句台本');
  act(() => trigger.click());
  const lines = document.querySelectorAll('.ozScript button');
  expect(lines).toHaveLength(51);
  expect(document.activeElement).toBe(lines[0]);
  press('ArrowUp');
  expect(document.activeElement).toBe(lines[0]);
  press('End');
  press('ArrowDown');
  expect(document.activeElement).toBe(lines[50]);
  press('Home');
  press('ArrowDown');
  expect(document.activeElement).toBe(lines[1]);
  press('Escape');
  expect(document.querySelector('.ozScript')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  press('Escape');
  expect(document.activeElement).toBe(document.querySelector('.ozCurtain h1'));
});
it('does not appropriate native escape in an open language picker', () => {
  render('stage');
  act(() => button('逐句台本').click());
  const picker = document.querySelector('select')!;
  picker.focus();
  press('Escape');
  expect(document.activeElement).toBe(picker);
  expect(document.querySelector('.ozScript')).toBeTruthy();
  expect(document.querySelector('.ozCurtain')).toBeNull();
});
it('keeps the seat number and spoken name on the same ballot, including changes of mind', () => {
  render('case');
  const old = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  HTMLElement.prototype.scrollIntoView = vi.fn();
  const voice = document.querySelector('.ozQuote')!;
  const query = document.querySelector<HTMLButtonElement>('.ozCameras + .ozActions button')!;
  try {
    act(() => query.click());
  } finally {
    if (old) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', old);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  }
  const choices = document.querySelectorAll<HTMLButtonElement>('.ozBallot button');
  expect(choices).toHaveLength(4);
  expect(voice.getAttribute('aria-label')).toContain(choices[0].getAttribute('aria-label'));
  expect(choices[0].getAttribute('aria-label')).toMatch(/^1 号席/);
  expect(choices[3].getAttribute('aria-label')).toBe('证据不足');
  act(() => choices[0].click());
  act(() => choices[3].click());
  expect(choices[0].getAttribute('aria-pressed')).toBe('false');
  expect(document.querySelector('.ozBallot button[aria-pressed=true] .ozPickMark')?.parentElement).toBe(
    choices[3],
  );
});

it('discards optional reports independently of leaving and does not resume on cancel', () => {
  render('bus');
  expect(document.querySelector('.ozExitNote')).toBeNull();
  act(() => button('坐下，问问那个包').click());
  act(() => button('立即离开').click());
  const open = button('记录问题（可选）');
  act(() => open.click());
  expect(button('保存到本机').disabled).toBe(true);
  const radio = document.querySelector<HTMLInputElement>('.ozExitNote input[value=identity]')!;
  act(() => radio.click());
  expect(document.querySelector('.ozNotePreview')!.textContent).toBe('问题类型　被要求透露真实身份');
  act(() => button('清空并关闭').click());
  expect(document.activeElement).toBe(open);
  act(() => open.click());
  expect(document.querySelector('.ozExitNote input:checked')).toBeNull();
  press('Escape');
  expect(document.querySelector('.ozExitNote')).toBeNull();
  expect(document.querySelector('.ozCurtain,main blockquote,.ozSpeaker')).toBeNull();
  expect(document.querySelector('main audio[src], main audio source[src]')).toBeNull();
  for (const audio of document.querySelectorAll('main audio')) {
    expect((audio as HTMLAudioElement).paused).toBe(true);
  }
});

it('keeps window light separate from scene choice and suspends it while reading', () => {
  render('bus');
  const display = (key: string) =>
    act(() => document.querySelector<HTMLButtonElement>('[data-level=' + key + ']')!.click());
  expect(document.querySelector('.ozRainLight')).toBeNull();
  display('still');
  act(() => button('暖光').click());
  expect(document.querySelector('main')?.dataset.lamp).toBe('glow');
  act(() => button('工牌背面').click());
  expect(document.querySelector<HTMLElement>('.ozWindow')?.dataset.reading).toBe('true');
  display('reader');
  expect(document.querySelector('main')?.dataset.lamp).toBeUndefined();
  display('still');
  expect(button('暖光').getAttribute('aria-pressed')).toBe('true');
  act(() => button('收起工牌').click());
  expect(document.querySelector<HTMLElement>('.ozWindow')?.dataset.reading).toBe('false');
});

it.each(['stage', 'bus', 'case'])('conceals %s synchronously before page suspension', (scene) => {
  render(scene);
  act(() => {
    window.dispatchEvent(new Event('pagehide'));
    expect(document.querySelector<HTMLElement>('.ozShell')?.hidden).toBe(true);
    expect(window.render_game_to_text?.()).toBe('{"covered":true}');
  });
  expect(document.activeElement).toBe(document.querySelector('.ozCurtain h1'));
  act(() => {
    window.dispatchEvent(new Event('pageshow'));
  });
  expect(document.querySelector<HTMLElement>('.ozShell')?.hidden).toBe(true);
  act(() => button('展开并继续').click());
  expect(document.querySelector<HTMLElement>('.ozShell')?.hidden).toBe(false);
});

it('can decline a conversation mid-route without requiring a reason or a recorded ticket', () => {
  render('bus');
  act(() => button('站着聊，先看排班表').click());
  act(() => button('把原表给我看看').click());
  act(() => button('不聊了').click());
  expect(document.querySelector('.ozBus h1')?.textContent).toBe('让包也坐一会儿');
  expect(document.querySelector('.ozBus blockquote,.ozSlip,.ozExitNote,main audio[src]')).toBeNull();
  act(() => button('立即离开').click());
  expect(document.querySelector('main img,.ozWindow,.ozSlip,.oz-actor-ticket')).toBeNull();
  expect(document.querySelector('.ozExitNote')).toBeNull();
});

it('preserves the active line on network loss and never plays on reconnection', () => {
  render('stage');
  const audio = document.querySelector<HTMLAudioElement>('.ozShow audio')!;
  const play = vi.spyOn(audio, 'play').mockResolvedValue();
  const paused = vi.spyOn(audio, 'paused', 'get').mockReturnValue(false);
  audio.currentTime = 35;
  act(() => {
    window.dispatchEvent(new Event('offline'));
  });
  paused.mockReturnValue(true);
  expect(audio.pause).toHaveBeenCalled();
  expect(document.querySelector('.ozResume')?.textContent).toContain('00:35');
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
  expect(button('从停点听')).toBeTruthy();
  expect(button('从这句听')).toBeTruthy();
  expect(play).not.toHaveBeenCalled();
  act(() => button('−10s').click());
  expect(document.querySelector('.ozResume')).toBeNull();
  expect(document.querySelector('.ozTransport input')?.getAttribute('aria-valuetext')).toBe('00:25');
});

it('keeps a temporary subtitle fold local to dual mode and removes probes on exit', () => {
  render('stage');
  const mode = document.querySelector<HTMLSelectElement>('.ozCaptionPicker select')!;
  const pick = (value: string) =>
    act(() => {
      mode.value = value;
      mode.dispatchEvent(new Event('change', { bubbles: true }));
    });
  pick('both');
  const fold = button('收起英文字幕');
  act(() => fold.click());
  expect(button('展开英文字幕').getAttribute('aria-pressed')).toBe('true');
  expect(mode.value).toBe('both');
  pick('off');
  expect(document.querySelector('.ozCompactCue')).toBeNull();
  expect(document.querySelector('.ozCue')!.textContent).toBe('');
  pick('both');
  expect(button('收起英文字幕').getAttribute('aria-pressed')).toBe('false');
});
