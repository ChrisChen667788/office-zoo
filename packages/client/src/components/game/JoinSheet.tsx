import { TraceImport } from './TraceImport';
import { joinError } from './seatText';
import { useEffect, useRef, useState } from 'react';
import { HUMAN_ROLES, maxHumanSeats, type HumanRoleId } from '@furball/shared';
import { useT } from '../../utils/i18n';
import { roomText } from './relationshipModel';
import Sheet from '../ui/Sheet';
import Glyph, { type GlyphName } from '../ui/Glyph';
type Words = ReturnType<typeof roomText>['t'];
const glyphs: Record<HumanRoleId, GlyphName> = {
  hr: 'mic',
  union: 'people',
  lawyer: 'shield',
  reporter: 'pen',
};
export function roleWords(t: Words) {
  return {
    hr: [
      t('会议主持', 'Chair', '司会', '회의 진행자'),
      t(
        '点名请一位同事解释',
        'Ask a colleague to explain',
        '一人を指名して理由を聞く',
        '동료를 지목해 설명을 요청해요',
      ),
    ],
    union: [
      t('工会代表', 'Union rep', '組合代表', '노조 대표'),
      t('替被质疑的同事发声', 'Speak up for a colleague', '疑われた仲間をかばう', '의심받는 동료를 변호해요'),
    ],
    lawyer: [
      t('场边律师', 'Counsel', '弁護士', '변호사'),
      t('提醒大家留意规则', 'Point out a rule', 'ルールの見落としを指摘', '규칙을 다시 짚어 줘요'),
    ],
    reporter: [
      t('媒体记者', 'Reporter', '記者', '기자'),
      t('追问说法里的矛盾', 'Question conflicting claims', '証言の矛盾を追及', '엇갈린 주장을 확인해요'),
    ],
  };
}
type Options = {
  kind: 'guest' | 'seat';
  live: boolean;
  players: { id: string; name: string }[];
  total: number;
  taken: Record<string, boolean>;
  publicTopics: boolean;
  response?: { ok: boolean; reason?: string };
  claim: (id: string) => void;
  close: () => void;
};
export function JoinSheet({
  kind,
  live,
  players,
  total,
  taken,
  publicTopics,
  response,
  claim,
  close,
}: Options) {
  const { locale } = useT(),
    { t } = roomText(locale);
  const [pending, setPending] = useState<string>();
  const [late, setLate] = useState(false);
  const received = useRef(response);
  const seat = kind === 'seat';
  const left = Math.max(
    0,
    Math.min(
      maxHumanSeats(total) - Object.values(taken).filter(Boolean).length,
      players.filter((p) => !taken[p.id]).length,
    ),
  );
  const profiles = roleWords(t);
  const choices = seat
    ? players.map((p) => ({ id: p.id, label: p.name, desc: '', icon: 'seat' as GlyphName }))
    : HUMAN_ROLES.map((r) => ({
        id: r.id,
        label: profiles[r.id][0],
        desc: profiles[r.id][1],
        icon: glyphs[r.id],
      }));
  useEffect(() => {
    if (response === received.current) return;
    received.current = response;
    setLate(false);
    setPending(undefined);
  }, [response]);
  useEffect(() => {
    if (!pending) return;
    const handle = window.setTimeout(() => {
      setPending(undefined);
      setLate(true);
    }, 6500);
    return () => window.clearTimeout(handle);
  }, [pending]);
  const title = seat
    ? t('选择空座', 'Take a seat', '席を選ぶ', '자리 선택')
    : t('选择嘉宾身份', 'Join as a guest', 'ゲストを選択', '게스트 선택');
  const feedback = !live
    ? t('正在重连，请稍候', 'Reconnecting…', '再接続中…', '다시 연결 중…')
    : pending
      ? t('正在确认…', 'Joining…', '確認中…', '확인 중…')
      : late
        ? t(
            '还没收到确认，请检查席位。',
            'No response yet. Check availability.',
            '応答がありません。空席をご確認ください。',
            '응답이 없어요. 빈자리를 확인해 주세요.',
          )
        : response && !response.ok
          ? joinError(t, response.reason)
          : null;
  return (
    <Sheet
      title={title}
      className="oz-join"
      actionKeys
      closeLabel={t('关闭', 'Close', '閉じる', '닫기')}
      onClose={close}
    >
      <div className="oz-join-body" lang={locale}>
        <p>
          {seat
            ? t(
                '轮到你时发言和投票。超时后 AI 会接手。',
                'Speak and vote on your turn. AI steps in if time runs out.',
                '自分の番で発言と投票ができます。時間切れで AI が代わります。',
                '차례가 오면 발언하고 투표하세요. 시간이 지나면 AI가 대신해요.',
              )
            : publicTopics
              ? t(
                  '全桌都能看到原文。导演每分钟选题，AI 只收到问题。',
                  'Everyone sees your message. AI only gets the selected question.',
                  '原文は全員に公開され、AI には選ばれた質問だけが届きます。',
                  '원문은 모두에게 공개되고 AI는 선택된 질문만 받아요.',
                )
              : t(
                  '全桌都能看到你的发言，AI 也会读到原话。',
                  'Everyone at the table, including AI, can read your words.',
                  '発言は全員に公開され、AI にも共有されます。',
                  '내 발언은 AI를 포함해 모두에게 공개돼요.',
                )}
        </p>
        <div role="status">
          {feedback ??
            (seat
              ? t(
                  '任选一位接手 · 真人名额剩 ' + left + ' 个',
                  'Pick one · Human slots left: ' + left,
                  '一人を選択 · 参加枠は残り ' + left + ' 人',
                  '한 명 선택 · 참여 가능 ' + left + '명',
                )
              : t('每个身份限一人', 'One guest per role', '各役一人まで', '역할별 한 명'))}
        </div>
        <div className="oz-join-options" data-seats={seat}>
          {choices.map((o) => {
            const unavailable = taken[o.id] || (seat && !left);
            return (
              <button
                key={o.id}
                disabled={!live || unavailable}
                aria-disabled={!!pending || unavailable || !live}
                aria-busy={pending === o.id}
                onClick={() => {
                  if (pending || unavailable || !live) return;
                  setPending(o.id);
                  setLate(false);
                  claim(o.id);
                }}
              >
                <Glyph name={unavailable ? 'lock' : o.icon} size={21} />
                <span>
                  <strong>
                    <bdi>{o.label}</bdi>
                  </strong>
                  {unavailable ? (
                    <small>{t('已满', 'Taken', '満席', '마감')}</small>
                  ) : (
                    o.desc && <small>{o.desc}</small>
                  )}
                </span>
                {!unavailable && <Glyph name="right" size={16} />}
              </button>
            );
          })}
        </div>
        {!seat && <TraceImport />}
      </div>
    </Sheet>
  );
}
