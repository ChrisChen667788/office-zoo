import { FilmProof } from './FilmProof';
import { useLayoutEffect, useRef, useState } from 'react';
import type { PublicRecap } from '@furball/shared';
import Glyph from '../ui/Glyph';
import { publicFilm, savePublicFilm } from './publicFilm';
import type { Scorecard } from './scorecard';

export function PublicFilmButton({
  data,
  selected,
  wide,
  blocked,
}: {
  data: Scorecard;
  selected: PublicRecap;
  wide: boolean;
  blocked: boolean;
}) {
  const active = useRef<AbortController | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [proof, showProof] = useState(false);
  const pages = publicFilm(data, selected);
  const cancel = () => {
    active.current?.abort();
    active.current = null;
  };
  useLayoutEffect(() => cancel, []);
  const toggle = async () => {
    if (active.current) {
      cancel();
      setSeconds(null);
      setNote('已取消，未下载短片。');
      return;
    }
    const handle = new AbortController();
    active.current = handle;
    setSeconds(0);
    setNote('');
    try {
      await savePublicFilm(pages, wide, handle.signal, (s) => {
        if (!handle.signal.aborted) setSeconds(s);
      });
      if (!handle.signal.aborted) setNote('已请求下载无声短片。');
    } catch {
      if (!handle.signal.aborted) setNote('短片没录完整，请留在当前页重试，或直接保存 PNG。');
    } finally {
      if (active.current === handle) {
        active.current = null;
        setSeconds(null);
      }
    }
  };
  return (
    <div className="oz-public-film">
      <button type="button" onClick={toggle} disabled={blocked && seconds === null}>
        <Glyph name={seconds === null ? 'play' : 'stop'} size={18} />
        {seconds === null ? '保存 6 秒短片' : '取消录制'}
        {seconds !== null && <span aria-hidden="true">{seconds} / 6 秒</span>}
      </button>
      <details onToggle={(e) => showProof(e.currentTarget.open)}>
        <summary>查看分镜与公开范围</summary>
        <p>无声短片，含 AI 标识。仅有公开统计，不含人名、头像、发言和个人票。切换比例或关闭会取消录制。</p>
        {proof && <FilmProof pages={pages} wide={wide} blocked={blocked || seconds !== null} />}
      </details>
      <div role="status">{seconds === null ? note : '录制中，请留在当前页。'}</div>
    </div>
  );
}
