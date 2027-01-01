import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import Glyph, { type GlyphName } from './Glyph';
import { useT } from '../../utils/i18n';
import './desk.css';

type Tone = 'stage' | 'deal' | 'team' | 'report';

export function Desk({
  back,
  to,
  tone,
  children,
}: {
  back: string;
  to: string | (() => void);
  tone: Tone;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { t } = useT();
  return (
    <div className="oz-page oz-workspace" data-tone={tone}>
      <header>
        <button
          data-home-link={to === '/' || undefined}
          type="button"
          onClick={() => (typeof to === 'string' ? navigate(to) : to())}
        >
          <Glyph name="back" size={18} />
          {back}
        </button>
        <span role="note" data-ai-label="inline" aria-label={t('ai.notice')}>
          {t('ai.noticeShort')}
        </span>
      </header>
      <main>{children}</main>
    </div>
  );
}

export function Cover({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
  return (
    <div className="desk-cover">
      <div>
        <div className="oz-kicker">{label}</div>
        <h1>{title}</h1>
        {children}
      </div>
      <span className="oz-collectible" aria-hidden="true" />
    </div>
  );
}

export function Heading({
  icon,
  children,
  aside,
}: {
  icon: GlyphName;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="desk-heading">
      <h2>
        <Glyph name={icon} />
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function Notice({ error = false, children }: { error?: boolean; children: ReactNode }) {
  return (
    <div className="desk-notice" role={error ? 'alert' : 'status'}>
      <Glyph name={error ? 'warning' : 'check'} />
      <div>{children}</div>
    </div>
  );
}

export function LoadState({ label, failed, retry }: { label: string; failed: boolean; retry: () => void }) {
  return (
    <div className="desk-state" role={failed ? 'alert' : 'status'}>
      <Glyph name={failed ? 'warning' : 'clock'} />
      {failed ? (
        <>
          <span>{label}暂时打不开</span>
          <button type="button" className="desk-btn" onClick={retry}>
            <Glyph name="retry" size={16} />
            重试
          </button>
        </>
      ) : (
        <>正在读取{label}…</>
      )}
    </div>
  );
}

// Read-only requests time out, never overwrite a new route and never convert an error into an empty collection.
export function useDeskData<T>(url: string | null, decode: (json: any) => T, userId?: string) {
  const [state, set] = useState<{ url: string; value?: T; failed: boolean }>({ url: '', failed: false });
  const [revision, bump] = useState(0);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    let live = true;
    const timer = setTimeout(() => controller.abort(), 10000);
    fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: userId ? { 'X-User-Id': userId } : {},
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(decode)
      .then((value) => {
        if (live) set({ url, value, failed: false });
      })
      .catch(() => {
        if (live) set({ url, failed: true });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, revision, userId, decode]);
  return {
    value: state.url === url ? state.value : undefined,
    failed: state.url === url && state.failed,
    retry: () => {
      set({ url: '', failed: false });
      bump((n) => n + 1);
    },
  };
}
