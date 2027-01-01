import { useState } from 'react';
import { usePlayers, useGameId, useRound, useSpeechHistory } from '../../stores/gameStore';
import { useT } from '../../utils/i18n';
import { roomText } from './relationshipModel';
import { type Pair, sourcePair, stillVisible, compareClaims, fields, type Field } from './sourcePair';
import Sheet from '../ui/Sheet';
import Glyph from '../ui/Glyph';
import './compareQuotes.css';

export default function CompareQuotes({ index, reference }: { index: number; reference: number }) {
  const [pair, open] = useState<Pair | null>(null);
  const history = useSpeechHistory(),
    game = useGameId() ?? '',
    round = useRound();
  const { t } = roomText(useT().locale);
  const ref = history[index]?.evidence?.[reference];
  const available = ref && history[index]?.round === round ? sourcePair(history, index, ref, game) : null;
  if (!pair && !available) return null;
  const live = pair && pair.a.round === round && stillVisible(pair, history, game);
  return (
    <>
      {available && (
        <button
          type="button"
          className="oz-compare-open"
          onClick={(ev) => {
            ev.currentTarget.focus({ preventScroll: true });
            open(available);
          }}
        >
          <Glyph name="book" size={16} />
          {t('对照原话', 'Compare', '比較', '비교')}
        </button>
      )}
      {pair && (
        <Sheet
          title={t('对照原话', 'Compare', '比較', '비교')}
          closeLabel={t('关闭', 'Close', '閉じる', '닫기')}
          actionKeys
          className="oz-compare"
          onClose={() => open(null)}
        >
          {live ? (
            <Quotes pair={pair} />
          ) : (
            <p className="oz-compare-lost" role="status">
              {t(
                '原话已更新或不在本轮，请关闭后重新选择。',
                'Source changed. Close and select again.',
                '出典が変わりました。選び直してください。',
                '출처가 변경되었습니다. 다시 선택하세요.',
              )}
            </p>
          )}
        </Sheet>
      )}
    </>
  );
}
function Quotes({ pair }: { pair: Pair }) {
  const { t } = roomText(useT().locale);
  const [field, setField] = useState<Field | null>(null);
  const comparison = compareClaims(pair, usePlayers());
  const hint = {
    incomplete: t(
      '有原话缺少明确记录。先核实原句。',
      'A statement is unclear. Check the wording.',
      '明確な記録がありません。原文を確認してください。',
      '기록이 불분명합니다. 원문을 확인하세요.',
    ),
    unresolved: t(
      '称呼无法唯一对应本桌席位。先问清说的是谁。',
      'The name does not identify one seat. Ask who they mean.',
      '名前だけでは席を特定できません。誰のことか確認しましょう。',
      '이름만으로는 좌석을 특정할 수 없어요. 누구를 말하는지 물어보세요.',
    ),
    different: t(
      '说的是两个人。两句话可以同时成立。',
      'Different people. Both statements could hold.',
      '別の人の話です。両方とも成り立ちます。',
      '서로 다른 사람이에요. 두 말 모두 성립할 수 있어요.',
    ),
    later: t(
      '说的是同一个人，时间标记不同。中间发生了什么？',
      'Same person, different time labels. What happened in between?',
      '同じ人ですが時刻が異なります。その間に何がありましたか？',
      '같은 사람이지만 시간이 달라요. 그 사이에 무슨 일이 있었나요?',
    ),
    same: t(
      '两人说法一致。还要查各自是怎么知道的。',
      'Both accounts agree. Check their sources.',
      '証言が一致しています。情報源も確認しましょう。',
      '두 말이 일치해요. 각자 어떻게 알았는지 확인하세요.',
    ),
    split: t(
      '同一个人，同一时间，地点却对不上。可以追问谁亲眼看见了。',
      'Same person and time, different places. Who saw it firsthand?',
      '同じ人、同じ時刻で場所が違います。誰が直接見ましたか？',
      '같은 사람, 같은 시각인데 장소가 달라요. 누가 직접 봤나요?',
    ),
  }[comparison.scope];
  const unknown = t('没有明确说', 'Not explicit', '明記なし', '명시되지 않음');
  return (
    <div className="oz-compare-body">
      <p>
        {t(
          '只对照本轮发言。提到的内容仍需查证。',
          'Compare public statements, not verified facts.',
          '公開発言のみ。事実確認は別途必要です。',
          '공개 발언만 비교합니다. 사실 확인이 필요합니다.',
        )}
      </p>
      <div className="oz-compare-duo">
        {[pair.a, pair.b].map((row, i) => (
          <article key={i}>
            <strong>
              <span>{i ? 'B' : 'A'}</span>
              {row.playerName}
            </strong>
            <small>
              {t('本轮记录', 'Entry', '記録', '기록')} #{(i ? pair.second : pair.first) + 1}
            </small>
            <p>{row.text}</p>
          </article>
        ))}
      </div>
      <div className="oz-compare-actions">
        {fields.map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={field === k}
            onClick={() => setField(field === k ? null : k)}
          >
            <Glyph name={k === 'time' ? 'clock' : 'office'} size={18} />
            {k === 'time' ? t('核对时间', 'Time', '時刻', '시간') : t('核对地点', 'Place', '場所', '장소')}
          </button>
        ))}
      </div>
      <div role="status">
        {field ? (
          <>
            {comparison.rows.map((record, i) => (
              <div key={i} className="oz-claim-line">
                <b>
                  {i ? 'B' : 'A'} · #{(i ? pair.second : pair.first) + 1}
                </b>
                {record ? (
                  <span>
                    {record.person} · <strong>{record[field]}</strong>
                  </span>
                ) : (
                  unknown
                )}
              </div>
            ))}
            <div className="oz-claim-hint">{hint}</div>
          </>
        ) : (
          t(
            '选择一项，只读原句，不消耗调查次数。',
            'Choose a detail. This costs no actions.',
            '項目を選んでください。回数は消費しません。',
            '항목을 선택하세요. 조사 횟수는 그대로입니다.',
          )
        )}
      </div>
    </div>
  );
}
