/**
 * KillFlashOverlay — v0.5.1-A.
 *
 * Drops a fullscreen red flash + screen shake the moment a kill event fires.
 * Sits in front of EliminationReveal in z-order so the flash hits first
 * (~250 ms) and EliminationReveal's longer dramatic overlay slides in over
 * top of the fading flash. Together they make the "被裁瞬间" feel like a
 * cinematic moment instead of a calm log entry.
 *
 * Driven by a monotonic id prop — bumping the id re-triggers the animation,
 * passing the same id is a no-op (idempotent). The parent component (Classic /
 * Immersive) bumps the id inside the `'game:kill'` socket handler.
 *
 * Animation budget: 0.45 s total (flash + shake). Tries to hand off cleanly
 * before EliminationReveal's spring anim kicks in at ~0.5 s.
 */
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { sfx } from '../../utils/sfx';

interface KillFlashOverlayProps {
  /** Bump this number whenever a fresh kill event lands. Same id = no-op. */
  triggerId: number;
}

const FLASH_DURATION_MS = 450;

export default function KillFlashOverlay({ triggerId }: KillFlashOverlayProps) {
  const reduced = useReducedMotion();
  const lastPlayed = useRef(0);
  const [visible, setVisible] = useState(0);
  useEffect(() => {
    if (!triggerId) { setVisible(0); return; }
    if (triggerId !== lastPlayed.current) {
      lastPlayed.current = triggerId;
      try { sfx.playKill(); } catch { /* audio may be locked */ }
    }
    setVisible(triggerId);
    // React owns this node. Removing it by hand can crash the next round
    // when the reconciler detaches the same node a second time.
    const timer = setTimeout(() => setVisible(0), FLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [triggerId]);

  if (reduced || !triggerId || visible !== triggerId) return null;
  return (
    <motion.div key={triggerId} data-testid="kill-flash" aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{
        opacity: [0, 1, 0.55, 0],
        x: [0, -8, 6, -4, 3, 0],   // shake left/right
      }}
      exit={{ opacity: 0 }}
      transition={{
        opacity: { duration: FLASH_DURATION_MS / 1000, times: [0, 0.05, 0.35, 1] },
        x:       { duration: 0.30, times: [0, 0.2, 0.4, 0.6, 0.8, 1] },
      }}
      // pointer-events:none — never intercept clicks
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95, // above EliminationReveal's z-80 backdrop, below modals (z-100+)
        pointerEvents: 'none',
        // Inset shadow + radial gradient = "blood on the lens" feel
        background:
          'radial-gradient(ellipse at center, rgba(255,40,80,0.0) 25%, rgba(255,40,80,0.55) 100%)',
        boxShadow: 'inset 0 0 240px 80px rgba(255,40,80,0.85)',
        // Safari sometimes ignores filter on fixed elements unless we hint
        willChange: 'opacity, transform',
      }}
    />
  );
}
