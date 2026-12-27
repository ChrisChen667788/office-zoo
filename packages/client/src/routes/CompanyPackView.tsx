import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Cover, Desk, Heading, LoadState, Notice, useDeskData } from '../components/ui/Desk';
import { getUserId } from '../utils/userId';
import { cleanRows, unpack, PERSONALITY_HINTS, ROLE_HINTS } from '../utils/pack';
import Glyph from '../components/ui/Glyph';
import './pack.css';

export default function CompanyPackView() {
  const navigate = useNavigate();
  const { packId } = useParams();
  const { value: pack, ...load } = useDeskData(
    '/api/company-pack/' + encodeURIComponent(packId || ''),
    unpack,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mine = pack?.ownerUserId === getUserId();
  async function copy() {
    if (!pack || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/company-pack', {
        method: 'POST',
        headers: { 'X-User-Id': getUserId(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: pack.name.slice(0, 28) + '（副本）', npcs: cleanRows(pack.npcs) }),
        signal: AbortSignal.timeout(12000),
      });
      if (r.status === 429) {
        setError('主题包已达 5 份上限。仍可直接使用这份名单。');
        return;
      }
      if (!r.ok) throw Error();
      const saved = unpack(await r.json());
      navigate('/company-pack/edit/' + saved.packId);
    } catch {
      setError('没有收到保存结果，请先在大厅核对副本。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Desk back="回大厅" to="/" tone="team">
      <Cover label="经典局　/　公司主题包" title={pack?.name || '同事名单'} />
      {!pack ? (
        <LoadState {...load} label="主题包" />
      ) : (
        <section className="desk-panel">
          <Heading icon="people" aside={<span>{pack.npcs.length} 人</span>}>
            {mine ? '我的名单' : '好友分享'}
          </Heading>
          <div className="pack-preview">
            {pack.npcs.map((n) => (
              <div key={n.name}>
                <span aria-hidden>{n.avatar || <Glyph name="people" />}</span>
                <div>
                  <strong>{n.name}</strong>
                  <p className="desk-detail">
                    {[
                      ROLE_HINTS.find((r) => r.id === n.role)?.label,
                      PERSONALITY_HINTS.find((r) => r.id === n.personality)?.label,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="desk-line pack-tools">
            <button className="desk-btn" data-primary onClick={() => navigate('/?pack=' + pack.packId)}>
              用这份名单设置对局
              <Glyph name="next" />
            </button>
            {mine && (
              <button className="desk-btn" onClick={() => navigate('/company-pack/edit/' + pack.packId)}>
                编辑名单
              </button>
            )}
            <button className="desk-btn" disabled={busy} onClick={copy}>
              <Glyph name="layers" />
              {busy ? '正在保存…' : '另存副本'}
            </button>
          </div>
          {error && <Notice error>{error}</Notice>}
        </section>
      )}
    </Desk>
  );
}
