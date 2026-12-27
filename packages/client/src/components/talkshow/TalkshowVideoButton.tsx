import {
  canRecordVideo,
  exportTalkshowPoster,
  exportTalkshowVideo,
  talkshowShareText,
  talkshowTimeline,
  TALKSHOW_MAX_BODY_SEC,
  type TalkshowVideoInput,
} from '../../utils/talkshowVideoExport';
import { triggerDownload } from '../../utils/videoExport';
import { trackEvent } from '../../utils/analytics';
import FilmActions from '../share/FilmActions';
import { ScorecardButton } from '../share/ScorecardButton';

export default function TalkshowVideoButton({
  input,
  getAudioBlob,
}: {
  input: Omit<TalkshowVideoInput, 'audioBlob' | 'aspect' | 'onProgress'>;
  getAudioBlob: () => Blob | null;
}) {
  const recordable = canRecordVideo();
  const audio = getAudioBlob();
  const seconds = Math.round(talkshowTimeline(input.fallbackDurationSec).totalSec);
  const summary = recordable
    ? '约 ' +
      seconds +
      ' 秒，正文最多 ' +
      TALKSHOW_MAX_BODY_SEC +
      ' 秒。含节目标题、角色、字幕和 AI 标识。' +
      (audio ? '配音无法解码时导出无声版。' : '当前仅有字幕，无配音。')
    : '浏览器不支持录制，将生成带 AI 标识的字幕海报。';
  return (
    <div data-testid="talkshow-video-export">
      <FilmActions
        key={JSON.stringify([input.title, input.text, input.personaLabel])}
        poster={!recordable}
        preview={summary}
        shareText={talkshowShareText(input.title)}
        render={(aspect, signal, onProgress) => {
          const blob = getAudioBlob();
          trackEvent('video_export_clicked', { mode: 'talkshow', aspect, recordable, has_audio: !!blob });
          const full = { ...input, audioBlob: blob, aspect, onProgress, signal };
          return recordable ? exportTalkshowVideo(full) : exportTalkshowPoster(full);
        }}
      >
        <ScorecardButton data={{ kind: 'stage', title: input.title, seconds: input.fallbackDurationSec }} />
        {!recordable && audio && (
          <button
            type="button"
            onClick={() =>
              triggerDownload({
                blob: audio,
                fileName: 'office-zoo-voice.mp3',
                mimeType: audio.type,
                durationMs: 0,
              })
            }
          >
            另存配音
          </button>
        )}
      </FilmActions>
    </div>
  );
}
