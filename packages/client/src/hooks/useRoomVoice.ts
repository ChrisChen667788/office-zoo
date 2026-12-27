import { useEffect, useRef } from 'react';
import {
  hasBrowserTTS,
  isAudioUnlocked,
  playTtsFromUrl,
  speakViaBrowserTTS,
  stopTts,
} from '../utils/audioUnlock';

type Line = {
  playerId: string;
  text: string;
  role?: string;
};
const feminine = new Set(['medic_cat', 'mimic_cat', 'silencer_dog', 'lover', 'pigeon', 'adventurer_cat']);

// Older servers don't send a negative acknowledgement. A successful audio
// packet or an explicit no-audio response takes precedence over the timer.
const LEGACY_WAIT = 4500;
export function createRoomVoice(onBlocked?: (blocked: boolean) => void) {
  let pending: Line | undefined;
  let claimed = false;
  let deviceAttempted = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let currentSpeaker: string | undefined;
  const cancel = () => {
    clearTimeout(timer);
    pending = undefined;
    currentSpeaker = undefined;
    claimed = false;
    deviceAttempted = false;
    stopTts();
  };
  const start = (playerId: string) => {
    cancel();
    currentSpeaker = playerId;
  };
  const deliver = async (playerId: string, audioUrl?: string) => {
    const line = pending;
    if (!line || line.playerId !== playerId || claimed) return;
    if (!audioUrl && (deviceAttempted || !hasBrowserTTS())) return;
    claimed = true;
    clearTimeout(timer);
    if (audioUrl) {
      const ok = await playTtsFromUrl(audioUrl).catch(() => false);
      if (line !== pending) return;
      if (ok) {
        onBlocked?.(false);
        return;
      }
    }
    if (!deviceAttempted && hasBrowserTTS()) {
      deviceAttempted = true;
      const genderHint = !line.role ? undefined : feminine.has(line.role) ? 'female' : 'male';
      try {
        await speakViaBrowserTTS(line.text, { genderHint, reportFailure: true });
        if (line === pending) onBlocked?.(false);
        return;
      } catch {
        // A legacy server may deliver a valid clip after the device refused
        // to speak. Accept that clip without retrying the same device.
        if (line === pending && !audioUrl) claimed = false;
      }
    }
    if (line === pending && !isAudioUnlocked() && (audioUrl || hasBrowserTTS())) onBlocked?.(true);
  };
  const queue = (line: Line) => {
    if (currentSpeaker !== line.playerId || pending) start(line.playerId);
    pending = { ...line };
    timer = setTimeout(() => {
      void deliver(line.playerId);
    }, LEGACY_WAIT);
  };
  const finish = (playerId: string) => {
    if (currentSpeaker !== playerId) return false;
    cancel();
    return true;
  };
  return { start, queue, deliver, finish, cancel, idle: () => currentSpeaker === undefined };
}

export function useRoomVoice(
  room: string | null | undefined,
  connected: boolean,
  onBlocked?: (blocked: boolean) => void,
) {
  const ref = useRef<ReturnType<typeof createRoomVoice>>();
  if (!ref.current) ref.current = createRoomVoice(onBlocked);
  const voice = ref.current;
  useEffect(() => {
    if (connected) return voice.cancel;
  }, [room, connected, voice]);
  return voice;
}
