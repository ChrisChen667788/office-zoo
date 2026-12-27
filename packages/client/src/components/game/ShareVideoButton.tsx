import { useState } from 'react';
import { pickHighlights } from '../../services/highlightPicker';
import { fetchHighlightCaptions } from '../../services/highlightCaptionClient';
import { exportShareVideo } from '../../utils/videoExport';
import {
  useAvatarUrls,
  useEliminationLog,
  usePlayers,
  usePredictionLog,
  useRound,
  useSpeechHistory,
  useWinner,
  useGameId,
} from '../../stores/gameStore';
import { trackEvent } from '../../utils/analytics';
import FilmActions from '../share/FilmActions';
import { ScorecardButton } from '../share/ScorecardButton';

export default function ShareVideoButton() {
  const id = useGameId();
  return <ClassicFilm key={id} />;
}
function ClassicFilm() {
  const replayId = useGameId();
  const players = usePlayers(),
    eliminationLog = useEliminationLog(),
    history = useSpeechHistory(),
    round = useRound(),
    outcome = useWinner(),
    winner = outcome?.replace(/^(cat|dog|neutral)_win$/, '$1'),
    avatarUrls = useAvatarUrls(),
    predictionLog = usePredictionLog();
  const [extras, setExtras] = useState(false);
  const [captions, setCaptions] = useState(false);
  const highlights = pickHighlights({
    players,
    eliminationLog,
    winner,
    totalRounds: round,
    speeches: extras
      ? history.map((s) => ({
          playerId: s.playerId,
          playerName: s.playerName,
          text: s.text,
          role: s.role,
          round,
        }))
      : [],
    predictionLog: extras ? predictionLog : [],
  });
  return (
    <div style={{ maxWidth: '100%', width: 440 }}>
      <details className="oz-film-review">
        <summary>查看导出内容 · {highlights.length} 个片段</summary>
        <label>
          <input type="checkbox" checked={extras} onChange={() => setExtras((v) => !v)} />
          加入公开发言和个人竞猜
        </label>
        <label>
          <input type="checkbox" checked={captions} onChange={() => setCaptions((v) => !v)} />
          发送片段到本站，请模型润色字幕
        </label>
        <ol>
          {highlights.map((h, i) => (
            <li key={i}>
              {h.headline} {h.body}
            </li>
          ))}
        </ol>
      </details>
      <FilmActions
        key={String(extras) + String(captions)}
        preview={
          '30 秒无声集锦，含角色名、淘汰结果和 AI 标识。' +
          (extras ? '可包含发言和竞猜。' : '不含发言和竞猜。') +
          (captions ? '会请求模型润色。' : '保留原始字幕。')
        }
        shareText="OFFICE ZOO · 本局回顾（AI 生成）"
        render={async (aspect, signal, onProgress) => {
          trackEvent('video_export_clicked', { mode: 'classic', aspect });
          const lines = captions ? await fetchHighlightCaptions(highlights, signal) : null;
          signal.throwIfAborted();
          return exportShareVideo({
            highlights: lines ? highlights.map((h, i) => ({ ...h, caption: lines[i] })) : highlights,
            avatarUrls,
            winner,
            aspect,
            onProgress,
            signal,
          });
        }}
      >
        <ScorecardButton
          replayId={replayId}
          data={{
            kind: 'classic',
            winner: outcome ?? 'none',
            joined: players.length,
            retained: players.filter((p) => p.isAlive).length,
            rounds: round,
          }}
        />
      </FilmActions>
    </div>
  );
}
