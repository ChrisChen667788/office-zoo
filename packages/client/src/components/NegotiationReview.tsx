import { useState } from 'react';
import { practiceLabel, practiceCue, type NegotiationCue } from '@furball/shared';
import type { FiredMessage, FiredScores, PersonalityId } from '../stores/firedStore';
import AiGeneratedBadge from './ui/AiGeneratedBadge';
import { useT } from '../utils/i18n';
import './negotiation.css';

export function LiveTurn({ text, opening }: { text: string; opening: boolean }) {
  const { t } = useT();
  return (
    <div className="oz-hr-live">
      <div className="oz-hr-line">
        <span className="oz-hr-wave" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span role="status">{opening ? 'HR 正在准备开场…' : 'HR 正在回应…'}</span>
        <AiGeneratedBadge />
      </div>
      {text && (
        <div aria-live="off">
          <p className="oz-hr-words">{text}</p>
          <p data-ai-label="legal">{t('ai.legalDisclaimer')}</p>
        </div>
      )}
    </div>
  );
}

export function PracticeHint({ cue }: { cue: NegotiationCue }) {
  return (
    <details className="oz-hr-tip">
      <summary>
        <span>{practiceLabel(cue.currentTactic)}</span>
        <span>
          模拟阻力 {cue.before} → {cue.defensiveness}
        </span>
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      <p>{cue.reason}按你的措辞模拟，不计入评分。</p>
    </details>
  );
}

const axes: [keyof FiredScores, string][] = [
  ['legalKnowledge', '法律知识'],
  ['negotiationSkill', '谈判技巧'],
  ['emotionalControl', '情绪控制'],
  ['evidenceAwareness', '证据意识'],
];
const guide: Record<NegotiationCue['currentTactic'], string> = {
  opening: '先问清这次谈话要确认什么。',
  open: '试着追问一项具体条件，比如何时能收到答复。',
  terms: '条件谈清后，试着约定一个答复日期。',
  date: '约好时间后，试着请对方用邮件确认。',
  pressure: '把警告换成要求，写清你希望对方提供的材料。',
  record: '说清楚拿到材料后，你愿意怎样推进。',
  repeat: '换个角度，提出一项双方都能执行的安排。',
  proposal: '试着问对方，方案里哪一项还需要核对。',
};

function Rehearse({
  previous,
  personality,
  original,
  cue,
}: {
  previous: string[];
  personality: PersonalityId;
  original: string;
  cue: NegotiationCue;
}) {
  const [line, setLine] = useState(original);
  const next =
    line.trim() && line.trim() !== original.trim() ? practiceCue(personality, [...previous, line]) : null;
  return (
    <details className="oz-hr-rehearse">
      <summary>换个说法试试</summary>
      <p>{guide[cue.currentTactic]}</p>
      <textarea
        value={line}
        maxLength={2000}
        rows={3}
        onChange={(e) => setLine(e.target.value)}
        aria-label="改写这一句"
      />
      <p aria-live="polite">
        {next
          ? practiceLabel(next.currentTactic) +
            ' · 模拟阻力 ' +
            next.before +
            ' → ' +
            next.defensiveness +
            '。' +
            next.reason
          : '修改原话，查看措辞提示。'}
      </p>
      <p>仅在本页试写，不发给 AI，不改原分。</p>
    </details>
  );
}

export function PracticeReview({
  messages,
  personality,
}: {
  messages: FiredMessage[];
  personality: PersonalityId;
}) {
  const turns = messages.filter((m) => m.role === 'hr' && m.round && m.cue);
  const lines = messages.filter((m) => m.role === 'user').map((m) => m.content);
  const [selected, select] = useState(turns.length - 1);
  const msg = turns[selected];
  if (!msg?.cue || !msg.round) return null;
  const previous = turns
    .slice(0, selected)
    .reverse()
    .find((m) => m.scores);
  const lastRated = turns.filter((m) => m.scores).at(-1);
  const last = turns[turns.length - 1];
  return (
    <section className="oz-hr-review" aria-label="逐轮复盘">
      <h2>逐轮复盘</h2>
      <p>
        {last.outcomeSource === 'unrated-limit'
          ? '到达轮数上限，末轮评分缺失，本局不定级。'
          : last.outcomeSource === 'round-limit'
            ? '到达轮数上限，按末轮四项均分折算本局结果。'
            : '本局结果由 AI 根据谈判内容给出。'}
        {lastRated ? '最近一次有效评分在第 ' + lastRated.round + ' 轮。' : '本局没有有效评分。'}
      </p>
      <div className="oz-hr-rounds" role="group" aria-label="选择要复盘的轮次">
        {turns.map((m, i) => (
          <button
            type="button"
            key={m.id}
            aria-label={'查看第 ' + m.round + ' 轮'}
            aria-pressed={i === selected}
            onClick={() => select(i)}
          >
            {m.round}
          </button>
        ))}
      </div>
      <article key={msg.id}>
        <h3 aria-live="polite">
          第 {msg.round} 轮 · {practiceLabel(msg.cue.currentTactic)}
        </h3>
        <blockquote>{lines[msg.round - 1]}</blockquote>
        <p>
          {msg.cue.reason}模拟阻力 {msg.cue.before} → {msg.cue.defensiveness}，不计入评分。
        </p>
        {msg.scores ? (
          <>
            <dl>
              {axes.map(([axis, name]) => {
                const delta = previous?.scores ? msg.scores![axis] - previous.scores[axis] : null;
                return (
                  <div key={axis}>
                    <dt>{name}</dt>
                    <dd>
                      {msg.scores![axis]}
                      {delta !== null && (
                        <span data-change={Math.sign(delta)}>
                          {delta > 0 ? '+' : ''}
                          {delta === 0 ? '持平' : delta}
                        </span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <p>
              AI 对本轮的评分{previous ? '，变化值对比第 ' + previous.round + ' 轮' : '，每项满分 100 分'}。
            </p>
          </>
        ) : (
          <p>本轮没有有效评分，不参与比较。</p>
        )}
        <Rehearse
          previous={lines.slice(0, msg.round - 1)}
          original={lines[msg.round - 1] ?? ''}
          personality={personality}
          cue={msg.cue}
        />
      </article>
    </section>
  );
}
