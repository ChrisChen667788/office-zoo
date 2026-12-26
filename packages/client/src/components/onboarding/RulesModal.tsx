import {useEffect,useState} from 'react'
import Sheet from '../ui/Sheet'
const FIRST_VISIT_KEY = 'office-zoo.seen-rules';

export function markRulesSeen() {
  try { localStorage.setItem(FIRST_VISIT_KEY, '1'); } catch { /* quota/private-mode */ }
}

export function shouldAutoShowRules(): boolean {
  try { return localStorage.getItem(FIRST_VISIT_KEY) !== '1'; } catch { return false; }
}

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

const TOTAL_STEPS = 4;

export default function RulesModal({ open, onClose }: RulesModalProps) {
  const [step, setStep] = useState(0);

  // Reset to step 1 each time the modal opens. (If we kept the last
  // step, returning users would land mid-deck — awkward.)
  useEffect(() => { if (open) setStep(0); }, [open]);

  // Keyboard nav: Esc dismiss, ← / → step.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && step < TOTAL_STEPS - 1) setStep(step + 1);
      else if (e.key === 'ArrowLeft' && step > 0) setStep(step - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, step]);

  if(!open)return null
  return <Sheet title="玩法手册" onClose={onClose}>
    <div className="oz-guide">
      <div key={step} aria-live="polite">
        {step===0 && <Step1Modes/>}
        {step===1 && <Step2Factions/>}
        {step===2 && <Step3NewFeatures/>}
        {step===3 && <Step4Spectator/>}
      </div>
      <div className="oz-tabbar">
        <button className="oz-help" disabled={!step} onClick={()=>setStep(step-1)}>上一页</button>
        <span>{step+1} / {TOTAL_STEPS}</span>
        <button className="oz-main" onClick={()=>step<TOTAL_STEPS-1?setStep(step+1):onClose()}>{step===TOTAL_STEPS-1?'回到大厅':'下一页'}</button>
      </div>
    </div>
  </Sheet>
}

function Step1Modes() {
  return <div>
    <div className="text-sm mb-3">选一个喜欢的开场</div>
    {[
      ['裁了么','一对一和 HR 谈补偿。也可以跳过闯关，自己挑情境练习。'],
      ['经典局','选 6 至 12 名 AI 同事，听发言，猜身份，看谁会被投出公司。'],
      ['沉浸局','跟着声音和座位判断，谁在帮谁说话。'],
      ['班味单口','按话题选个短段子，或请 AI 为你写一段。'],
      ['双公司对抗','两组各 4 人，争市场、挖同事，也要提防自己公司里的内鬼。']
    ].map(([title,body],i)=><div className="oz-guide-row" key={title}>
      <span className="oz-collectible" style={{backgroundPosition:(i%3)*50+'% '+Math.floor(i/3)*100+'%'}}/>
      <div><strong>{title}</strong><p>{body}</p></div></div>)}
  </div>
}

function Step2Factions() {
  return (
    <div>
      <div className="text-xs tracking-[0.2em] uppercase mb-3 text-white/45">
        Step 2 · 谁打谁
      </div>
      <div className="space-y-2 mb-4">
        <FactionRow color="#4FC3F7" label="打工人" emoji="🐱"
          desc="票出所有资本家就赢" />
        <FactionRow color="#F44336" label="资本家" emoji="🐶"
          desc='夜里"优化"员工, 数量翻盘就赢' />
        <FactionRow color="#A855F7" label="摸鱼党" emoji="🪐"
          desc="独立胜利条件, 看你怎么浑水摸鱼" />
      </div>
      <div className="text-[10px] tracking-[0.18em] uppercase mt-4 mb-2 text-white/35">
        回合循环 · 5 phase
      </div>
      <div className="text-[11px] text-white/55 leading-relaxed">
        日常搬砖 → 紧急全员会 → 职场撕逼 → 投票裁员 → 重复
      </div>
    </div>
  );
}

/* ── Step 3 — 新功能 (v6.x) ─────────────────────────────────────── */

function Step3NewFeatures() {
  return (
    <div>
      <div className="text-xs tracking-[0.2em] uppercase mb-3 text-white/45">
        Step 3 · 进阶玩法
      </div>
      <div className="space-y-3">
        <FeatureRow icon="👻" title="前同事吐槽群"
          desc="被裁的鼠人在右下角群里实时吐槽场上活人, 自带 react 互动。" />
        <FeatureRow icon="💢" title="战术 @ (心理战)"
          desc="你给 AI 发匿名前同事爆料 — 它真听到, 真引用, 你能在 Profile 看命中率。" />
        <FeatureRow icon="✨" title="AI 引用了"
          desc="AI 在 speech 里真用了你的爆料? 金色 ✨ 标 + 一键跳到那句话。" />
      </div>
    </div>
  );
}

/* ── Step 4 — 旁观者工具 (v6.95) ───────────────────────────────────── */

function Step4Spectator() {
  return (
    <div>
      <div className="text-xs tracking-[0.2em] uppercase mb-3 text-white/45">
        Step 4 · 你的旁观者工具
      </div>
      <div className="text-[11px] text-white/55 leading-relaxed mb-3">
        你是旁观的 HR — 不下场, 但能 <b className="text-white/85">下注 / 干预 / 爆料</b>, 左右剧情走向。
      </div>
      <div className="space-y-3">
        <FeatureRow icon="🎰" title="旁观者下注盘"
          desc="每回合用筹码押「谁被投票开除」; 双公司局还能押「哪家公司笑到最后」. 赔率随场面实时动, 押中拿筹码。" />
        <FeatureRow icon="🛒" title="干预商店 · 筹码改剧情"
          desc="赢的筹码能花: 🛡护盾挡一刀 / 🔍内部邮件曝阵营线索 / 🎭聚光灯让某鼠加戏 / 📦猎头快递(双公司)逼跳槽。" />
        {/* v6.131 — Phase C 真人嘉宾上引导 */}
        <FeatureRow icon="🎤" title="上桌当嘉宾(真人参战)"
          desc="认领 真人HR/工会/律师/记者 四个场边角色, 你的发言真进 AI 耳朵 — AI 会点名回应你。🔗 邀请朋友同房一起上。" />
        {/* v6.155 — 占座当鼠人说明 */}
        <FeatureRow icon="🪑" title="占座当鼠人(深度参与)"
          desc="点「🪑 占座当鼠人」认领一个 AI 鼠人席位, 讨论时系统提示你发言、投票时你亲手投 — 超时由 AI 代打, 无缝兜底。" />
      </div>
    </div>
  );
}

/* ── Subcomponents ─────────────────────────────────────────────────── */

function FactionRow({ color, label, emoji, desc }: { color: string; label: string; emoji: string; desc: string }) {
  return (
    <div className="flex items-center gap-3" style={{
      padding: '6px 10px', borderRadius: 8,
      background: `${color}10`, border: `1px solid ${color}30`,
    }}>
      <span style={{ fontSize: 16 }}>{emoji}</span>
      <span className="text-sm font-bold" style={{ color, minWidth: 50 }}>{label}</span>
      <span className="text-[11px] text-white/55">{desc}</span>
    </div>
  );
}

function FeatureRow({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div style={{
      display: 'flex', gap: 12, padding: '10px 12px',
      borderRadius: 10,
      background: 'rgba(255,215,0,0.06)', border: '1px solid rgba(255,215,0,0.25)',
    }}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <div className="flex-1">
        <div className="text-sm font-black" style={{ color: '#FFD58A' }}>{title}</div>
        <div className="text-[11px] text-white/60 mt-0.5 leading-relaxed">{desc}</div>
      </div>
    </div>
  );
}
