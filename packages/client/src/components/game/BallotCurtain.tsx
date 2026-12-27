import Glyph from '../ui/Glyph';
import { pickLastWords } from './lastWords';
import './ballot.css';

export type BallotResult = {
  round: number;
  name?: string;
  personality?: string;
  total: number;
  support: number;
};
export function BallotCurtain({ round, result }: { round: number; result?: BallotResult }) {
  const face = result?.round === round ? result : undefined;
  return (
    <div className="oz-ballot" role="status" aria-atomic="true">
      <div className="oz-ballot-paper" data-unsealed={!!face}>
        <div className="oz-ballot-kicker">
          <Glyph name={face ? 'card' : 'lock'} size={18} />第 {round} 轮 · {face ? '开票结果' : '选票已封存'}
        </div>
        {!face ? (
          <>
            <h2>正在核票</h2>
            <div className="oz-ballot-stack" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <p>所有席位同时揭晓</p>
          </>
        ) : (
          <>
            <h2>{face.name || '本轮无人出局'}</h2>
            <p>
              {face.name ? '收到 ' + face.support + ' 票 · 出局' : '本轮有 ' + face.total + ' 张有效选票'}
            </p>
            {face.name && <blockquote>“{pickLastWords(face.personality, round)}”</blockquote>}
          </>
        )}
      </div>
    </div>
  );
}

const beats = ['入职', '走访', '质询', '投票', '揭晓'];
export function TestimonyProgress({ phase, round }: { phase: string; round: number }) {
  const step = (
    {
      lobby: 0,
      role_reveal: 0,
      free_roam: 1,
      meeting: 2,
      discussion: 2,
      voting: 3,
      vote_result: 4,
    } as Record<string, number>
  )[phase];
  if (step == null) return null;
  return (
    <div className="oz-beats" aria-label={'第 ' + round + ' 轮进度'} role="group">
      {beats.map((beat, i) => (
        <span key={beat} aria-current={step === i ? 'step' : undefined} data-done={step > i}>
          {beat}
        </span>
      ))}
    </div>
  );
}
