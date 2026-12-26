import Sheet from '../components/ui/Sheet'
import Glyph from '../components/ui/Glyph'
/**
 * Bar — v6.2.0 🍺 深夜酒馆 1v1 chat surface.
 *
 * Route: /bar/:archetype  (e.g., /bar/passive_aggressive)
 *
 * 设计 intent (米哈游风 - bar 夜景):
 *  - 整体 bg 用 mihoyo.mesh.barNight (amber → wine → black)
 *  - 顶部 archetype 立绘 + "STIGMA · NIGHT 4★" 风格 caption
 *  - 中间聊天流 — 用户右气泡, AI 左气泡, 间距大, 单条<= 40 字看起来才像聊天
 *  - 底部 input 简洁, "约一杯" 分享按钮
 *
 * 行为:
 *  1. 进入页面 -> GET /api/bar/profile/:archetype 拿 opener + vibe
 *  2. 渲染 AI opener 作为第一条消息
 *  3. 用户输入 -> POST /api/bar/reply -> 追加 AI reply
 *  4. 服务端自动 writeMemory, 这些对话会进 memory_entries, 下次玩
 *     classic mode 时同 archetype AI 会"记得你跟他聊过"
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getUserId } from '../utils/userId';
import { mihoyo } from '../constants/design';
import BarClusterShareModal from '../components/BarClusterShareModal';
import { requireModel } from '../utils/modelSetup';

interface Profile {
  archetype: string;
  opener: string;
  vibe: string;
}
interface BarMessage {
  role: 'user' | 'assistant';
  content: string;
  id: string;
}

const ARCHETYPE_DISPLAY: Record<string, string> = {
  passive_aggressive: '阴阳人',
  sass_master: '毒舌怪',
  sycophant: '舔狗派',
  hot_tempered: '暴躁老哥',
  introvert: '社恐怪',
  workaholic: '卷王',
  smooth_operator: '老狐狸',
  social_butterfly: '社牛蝶',
  contrarian: '杠精',
};

// Map archetype to a mihoyo element-tier accent.
const ELEMENT_FOR: Record<string, keyof typeof mihoyo.element> = {
  passive_aggressive: 'stigma',
  sass_master: 'void',
  sycophant: 'aurora',
  hot_tempered: 'inferno',
  introvert: 'frost',
  workaholic: 'solar',
  smooth_operator: 'solar',
  social_butterfly: 'aurora',
  contrarian: 'stigma',
};

export default function Bar() {
  const { archetype } = useParams();
  const [params] = useSearchParams();
  return <BarSession key={JSON.stringify([archetype, params.get('cluster')])} />;
}

function BarSession() {
  const navigate = useNavigate();
  const params = useParams<{ archetype: string }>();
  const archetype = (params.archetype ?? 'passive_aggressive');
  const myId = useMemo(() => getUserId(), []);
  const elem = ELEMENT_FOR[archetype] ?? 'void';

  const [profile, setProfile] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<BarMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();
  const incomingClusterId = searchParams.get('cluster');
  const [clusterId, setClusterId] = useState<string | null>(null);
  const [review, setReview] = useState<BarMessage[] | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [retry, setRetry] = useState(0)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const controller=new AbortController()
    setOffline(false)
    fetch('/api/bar/profile/'+encodeURIComponent(archetype),{signal:controller.signal})
      .then(r=>{if(!r.ok)throw new Error(); return r.json() as Promise<Profile>})
      .then(p=>{
        if(!p.opener)throw new Error()
        setProfile(p)
        setMessages([{role:'assistant', content:p.opener, id:'opener'}])
      }).catch(()=>{if(!controller.signal.aborted)setOffline(true)})
    return ()=>controller.abort()
  },[archetype,retry])

  useEffect(() => {
    // Auto-scroll on new message
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth' });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    if (!requireModel('bar')) return;
    setInput('');
    const userMsg: BarMessage = { role: 'user', content: text, id: 'u-' + Date.now() };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);
    try {
      const r = await fetch('/api/bar/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': myId },
        body: JSON.stringify({
          archetype,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          userMessage: text,
        }),
      });
      const json = await r.json() as { reply?: string; error?: string };
      if (json.reply) {
        setMessages((m) => [...m, { role: 'assistant', content: json.reply!, id: 'a-' + Date.now() }]);
      } else {
        setMessages((m) => [...m, { role: 'assistant', content: '(...沉默地举起酒杯)', id: 'err-' + Date.now() }]);
      }
    } catch {
      setMessages((m) => [...m, { role: 'assistant', content: '(酒保打了个手势, 网络断了)', id: 'err-' + Date.now() }]);
    } finally {
      setSending(false);
    }
  };

  const invite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin+'/bar/'+encodeURIComponent(archetype))
      setShareMsg('已复制酒馆链接，未附带聊天内容')
    } catch { setShareMsg('复制失败，请检查剪贴板权限。') }
  }
  const publish = async () => {
    if (!review || publishing || review.length<2) return
    setPublishing(true)
    setPublishError('')
    try {
      const endpoint=incomingClusterId?encodeURIComponent(incomingClusterId)+'/join':'create'
      const response=await fetch('/api/bar/cluster/'+endpoint,{
        method:'POST',headers:{'Content-Type':'application/json','X-User-Id':myId},
        body:JSON.stringify({archetype,transcript:review.map(({role,content})=>({role,content}))})
      })
      if(!response.ok)throw new Error()
      const result=await response.json()
      if(!result.id)throw new Error()
      setClusterId(result.id)
      setReview(null)
      setShareModalOpen(true)
    } catch { setPublishError('未能确认拼版结果，请检查网络或邀请是否仍然有效。') }
    finally {setPublishing(false)}
  }
  const share = () => {
    if (clusterId) {setShareModalOpen(true);return}
    setPublishError('')
    setReview(messages.filter(m=>!m.id.startsWith('err-')).map(m=>({...m,content:m.content.slice(0,500)})))
  }
  return (
    <div className="oz-page oz-bar">
      <header>
        <button onClick={()=>navigate('/')}><Glyph name="back"/> 返回大厅</button>
        <button onClick={invite}><Glyph name="people"/> 复制邀请链接</button>
      </header>
      <main>
        <div className="oz-host">
          <span aria-hidden className="oz-collectible"/>
          <div><h1>{ARCHETYPE_DISPLAY[archetype] ?? archetype}的酒馆</h1>
          <p>对话可能用于跨局记忆。请勿输入私人信息。</p></div>
        </div>
        <div className="oz-line">
          <span>{clusterId?'已生成拼版':incomingClusterId?'朋友邀你加入拼版，是否分享由你决定。':'和 AI 同事聊聊今天的事。'}</span>
          <button className="oz-help" disabled={sending || publishing || messages.length<3} onClick={share}>{clusterId?'查看拼版':'预览拼版'} <Glyph name="right" size={15}/></button>
        </div>
        {offline && <div role="alert">未能载入开场白。<button className="oz-help" onClick={()=>setRetry(i=>i+1)}>重新加载</button></div>}
        {review && <Sheet title="确认分享内容" onClose={()=>setReview(null)}>
          <div className="oz-setup">
            <p>以下对话将提交给服务器制作拼版。获得链接的人可能看到摘录。取消后可继续聊天。</p>
            <ol>{review.map(m=><li key={m.id}><b>{m.role==='user'?'我':'AI'}</b>　{m.content}</li>)}</ol>
            {publishError && <p role="alert">{publishError}</p>}
            <div className="oz-line">
              <button className="oz-secondary" disabled={publishing} onClick={()=>setReview(null)}>取消</button>
              <button className="oz-main" disabled={publishing||review.length<2} onClick={publish}>{publishing?'提交中…':incomingClusterId?'确认加入拼版':'确认创建拼版'}</button>
            </div>
          </div>
        </Sheet>}
        {/* Messages stream */}
        <div role="log" aria-label="聊天记录" ref={scrollerRef} className="flex-1 overflow-y-auto pr-1 space-y-3 pb-4">
          <AnimatePresence initial={false}>
            {messages.map((m) => (
              <motion.div key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className="max-w-[78%] px-4 py-2.5 rounded-2xl text-[14px] leading-relaxed"
                  style={m.role === 'user' ? {
                    background: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: 'rgba(255,255,255,0.95)',
                    borderTopRightRadius: 4,
                  } : {
                    background: mihoyo.element[elem].halo,
                    border: `1px solid ${mihoyo.element[elem].core}55`,
                    color: 'rgba(255,255,255,0.92)',
                    borderTopLeftRadius: 4,
                    textShadow: '0 1px 2px rgba(0,0,0,0.35)',
                  }}>
                  {m.content}
                </div>
              </motion.div>
            ))}
            {sending && (
              <motion.div key="typing"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="flex justify-start">
                <div className="px-4 py-2.5 rounded-2xl text-[14px] text-white/55 italic"
                  style={{ background: 'rgba(255,255,255,0.05)' }}>
                  (...在举杯)
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Composer */}
        <div className="sticky bottom-0 pt-2 pb-5 backdrop-blur-md"
          style={{
            background: 'linear-gradient(180deg, rgba(5,3,8,0) 0%, rgba(5,3,8,0.65) 30%)',
          }}>
          <div className="flex gap-2 items-end">
            <textarea
              value={input} aria-label="发送给 AI 同事"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
              }}
              placeholder={profile ? `跟「${ARCHETYPE_DISPLAY[archetype]}」说点啥…` : '加载中…'}
              rows={1}
              maxLength={500}
              disabled={!profile || sending}
              className="flex-1 resize-none rounded-2xl px-4 py-3 text-[14px] text-white outline-none focus:ring-1 disabled:opacity-50"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.15)',
              }}
            />
            <button
              onClick={send}
              disabled={!input.trim() || sending}
              className="px-5 py-3 rounded-2xl text-sm font-bold text-white disabled:opacity-30 active:scale-95 transition"
              style={{
                background: `linear-gradient(135deg, ${mihoyo.element[elem].core}, ${mihoyo.element.void.core})`,
                boxShadow: `0 6px 18px ${mihoyo.element[elem].glow}`,
              }}>
              {sending?'等待中':'发送'}
            </button>
          </div>
          {shareMsg && (
            <div className="text-center text-[11px] text-white/70 mt-2">{shareMsg}</div>
          )}
          <div className="text-right mt-2 text-xs text-white/70">{input.length} / 500</div>
        </div>
      </main>
      {/* v6.3 — 拼版分享 PNG 预览 modal. clusterId 由 share() 创建后塞入. */}
      <BarClusterShareModal
        open={shareModalOpen}
        clusterId={clusterId}
        archetype={archetype}
        archetypeLabel={ARCHETYPE_DISPLAY[archetype]}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}
