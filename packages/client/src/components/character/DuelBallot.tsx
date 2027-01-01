import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ALL_CHARACTER_NAMES } from '@furball/shared';
import { type Round, type PickRow, validId, draftFrom, duelApi, readRound } from '../../utils/duel';
import { getUserId } from '../../utils/userId';
import { receiptId } from '../../utils/manuscript';
import { Heading, Notice } from '../ui/Desk';
import Glyph from '../ui/Glyph';
import Sheet from '../ui/Sheet';
import { Pin, Traits, useCast } from './Cast';

function blanks() {
  return Array.from({ length: 3 }, () => ({ rat: '', personality: '' }));
}
function saved(key: string) {
  try {
    return draftFrom(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}
export default function DuelBallot({
  join,
  prior,
  seed,
  onJoined,
}: {
  join?: string;
  prior?: string;
  seed?: PickRow[] | null;
  onJoined?: (result?: Round) => void;
}) {
  const { l, trait, info } = useCast();
  const nav = useNavigate();
  const user = getUserId();
  const key = 'oz.prediction.' + user + '.' + (join ? 'join.' + join : 'new.' + (prior || ''));
  const [initial] = useState(() => saved(key));
  const [draft, setDraft] = useState(() => initial || { requestId: receiptId(), ballot: seed || blanks() });
  const rows = draft.ballot;
  const count = rows.filter((p) => p.personality).length;
  const [sheet, open] = useState<{ slot: number; step: 'cast' | 'trait' }>();
  const [error, fail] = useState('');
  const [busy, lock] = useState(false);
  const inFlight = useRef<AbortController | null>(null);
  const [storageError, warn] = useState(false);
  const [tip, setTip] = useState(
    initial
      ? l('已恢复本页选择。', 'Draft restored.')
      : seed
        ? l('已带入你上一局的选择，可直接修改。', 'Last picks loaded. Edit before sending.')
        : '',
  );
  useEffect(
    () => () => {
      inFlight.current?.abort();
      inFlight.current = null;
    },
    [],
  );
  function change(ballot: PickRow[]) {
    const next = { requestId: receiptId(), ballot };
    setDraft(next);
    fail('');
    open(undefined);
    setTip('');
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  function pick(slot: number, row: PickRow) {
    change(rows.map((item, i) => (i === slot ? row : item)));
  }
  async function send() {
    if (count !== 3 || inFlight.current) return;
    // A rematch may be sent without editing any of its prefilled rows.
    try {
      sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
      warn(true);
    }
    const ctl = new AbortController();
    inFlight.current = ctl;
    const timeout = setTimeout(() => ctl.abort(), 10000);
    lock(true);
    fail('');
    try {
      const r = await fetch(duelApi + (join ? '/' + join + '/join' : ''), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': user },
        signal: ctl.signal,
        body: JSON.stringify(draft),
      });
      if (join && (r.status === 409 || r.status === 404)) {
        if (inFlight.current === ctl) {
          fail(l('名额已变动，正在核对对局。', 'Checking the current seat.'));
          onJoined?.();
        }
        return;
      }
      if (!r.ok) throw Error();
      const json = await r.json();
      const result = join ? readRound(json) : undefined;
      if (result && (!result.scores || result.duel.role !== 'guest')) throw Error();
      const target = result ? result.duel.duelId : json.duelId;
      if (!validId(target) || (join && join !== target)) throw Error();
      if (inFlight.current !== ctl) return;
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* private tab */
      }
      void import('../../utils/achievements').then((m) => m.bumpProgress('duel_participated', 1));
      if (join) onJoined?.(result);
      else nav('/duel/' + target, { replace: true });
    } catch {
      if (inFlight.current === ctl)
        fail(
          l(
            '暂时没收到确认。保留原选择再试，不会重复开局。',
            'No confirmation. Retry the same picks safely.',
          ),
        );
    } finally {
      clearTimeout(timeout);
      if (inFlight.current === ctl) {
        inFlight.current = null;
        lock(false);
      }
    }
  }
  const selected = sheet && rows[sheet.slot];
  return (
    <div className="desk-grid">
      <section className="desk-panel">
        <Heading
          icon="vote"
          aside={
            <span role="status">
              {l('已配对', 'Ready')} {count} / 3
            </span>
          }
        >
          {l('我的预测', 'My picks', '私の予想', '내 예측')}
        </Heading>
        <div className="cast-progress" aria-hidden="true">
          {rows.map((r, i) => (
            <i key={i} data-done={!!r.personality} />
          ))}
        </div>
        {tip && <p className="desk-detail">{tip}</p>}
        <div className="cast-ballot">
          {rows.map(({ rat, personality }, slot) => (
            <div key={slot}>
              <button
                disabled={busy}
                className="desk-btn cast-person"
                onClick={(e) => {
                  e.currentTarget.focus({ preventScroll: true });
                  open({ slot, step: 'cast' });
                }}
                aria-haspopup="dialog"
                aria-label={
                  l('位置', 'Slot ') +
                  (slot + 1) +
                  ' · ' +
                  (rat ? l('更换角色 ', 'Change ') + rat : l('选角色', 'Choose character'))
                }
              >
                {rat ? <Pin name={rat} /> : <span className="cast-number">{'0' + (slot + 1)}</span>}
                <span>
                  {rat || l('选角色', 'Character', '同僚を選ぶ', '캐릭터')}
                  <small>
                    {rat ? info(rat).epithet : l('第 ' + (slot + 1) + ' 位同事', 'Slot ' + (slot + 1))}
                  </small>
                </span>
              </button>
              <button
                disabled={!rat || busy}
                className="desk-btn cast-mood"
                aria-haspopup="dialog"
                aria-label={
                  (rat || slot + 1) +
                  ' · ' +
                  (personality
                    ? l('更换性格 ', 'Change ') + trait(personality)
                    : l('猜性格', 'Predict trait'))
                }
                onClick={(e) => {
                  e.currentTarget.focus({ preventScroll: true });
                  open({ slot, step: 'trait' });
                }}
              >
                {personality ? trait(personality) : l('猜性格', 'Trait', '性格', '성격')}
                <Glyph name={personality ? 'pen' : rat ? 'plus' : 'lock'} size={16} />
              </button>
            </div>
          ))}
        </div>
        {error && <Notice error>{error}</Notice>}
        {storageError && (
          <Notice error>
            {l('当前不能保存草稿，请暂时不要刷新。', 'Storage unavailable. Keep this page open.')}
          </Notice>
        )}
        <button disabled={busy || count !== 3} onClick={send} className="desk-btn cast-submit" data-primary>
          <Glyph name={error ? 'retry' : 'ticket'} size={20} />
          {busy
            ? l('提交中…', 'Sending…')
            : error
              ? l('重试提交', 'Retry')
              : join
                ? l('锁定预测，查看比分', 'Lock in and compare', '予想を確定', '예측 확정')
                : l('生成邀请链接', 'Create invitation', '招待リンクを作成', '초대 링크 만들기')}
        </button>
        {sheet && selected && (
          <Sheet
            actionKeys
            title={
              sheet.step === 'cast'
                ? l('选择第 ' + (sheet.slot + 1) + ' 位同事', 'Character ' + (sheet.slot + 1))
                : selected.rat + ' · ' + l('猜本周性格', 'Predict a trait')
            }
            onClose={() => open(undefined)}
          >
            <div className="desk-confirm">
              {sheet.step === 'cast' ? (
                <div className="cast-options cast-roster">
                  {ALL_CHARACTER_NAMES.map((rat) => {
                    const taken = rows.some((p, i) => i !== sheet.slot && p.rat === rat);
                    return (
                      <button
                        className="desk-btn"
                        key={rat}
                        disabled={taken}
                        aria-pressed={selected.rat === rat}
                        onClick={() =>
                          pick(sheet.slot, selected.rat === rat ? selected : { rat, personality: '' })
                        }
                      >
                        <Pin name={rat} />
                        {rat}
                        <small>{taken ? l('已选', 'Taken') : info(rat).epithet}</small>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <>
                  <p className="desk-detail">{info(selected.rat).catchphrases[0]}</p>
                  <Traits
                    value={selected.personality}
                    onPick={(personality) => pick(sheet.slot, { ...selected, personality })}
                  />
                </>
              )}
            </div>
          </Sheet>
        )}
      </section>
      <aside className="desk-panel">
        <Heading icon="people">
          {join
            ? l('提交后一起揭晓', 'Reveal together')
            : l('怎么玩', 'How to play', '遊び方', '플레이 방법')}
        </Heading>
        <ol className="cast-rules">
          <li>
            {l(
              '选三位不同的同事，猜大家会给他们投什么性格。',
              'Choose three different colleagues and predict their most popular traits.',
            )}
          </li>
          <li>
            {join
              ? l(
                  '你看不到对方的选择。提交后，拿到链接的人都能看到双方预测。',
                  'Picks stay hidden until you join. Then anyone with the link can see both sides.',
                )
              : l(
                  '把链接发给一位好友。好友提交后，持有链接的人都能看到双方预测。',
                  'Invite a friend. Once they join, anyone with the link can see both sides.',
                )}
          </li>
          <li>
            {l(
              '猜中本周榜首性格得 1 分。榜单变动，比分也会变。预测不计入投票。',
              'Each match with the current weekly lead earns one point. Predictions do not cast votes.',
            )}
          </li>
        </ol>
        <button className="desk-btn" onClick={() => nav('/character-votes')} disabled={busy}>
          <Glyph name="chart" size={18} />
          {l('本周性格榜', 'Weekly votes', '今週の投票', '이번 주 투표')}
        </button>
      </aside>
    </div>
  );
}
