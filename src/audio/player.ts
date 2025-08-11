import { store } from '../state/store';
import { startAnimation, stopAnimation } from './waveform';

const player = document.getElementById('player') as HTMLAudioElement;

let previewTimer: number | null = null;

export function quickPreviewSelection(){
  const s = store.activeSet(); const q = s.questions[store.currentQ-1]; const stopAt = q.stopAt || q.audioEnd;
  if (!isFinite(q.audioStart) || !isFinite(stopAt) || stopAt <= q.audioStart) return;
  if (previewTimer){ clearTimeout(previewTimer); previewTimer = null; }
  player.currentTime = q.audioStart; player.play(); startAnimation(); const ms = Math.max(0, (stopAt - q.audioStart) * 1000); previewTimer = window.setTimeout(()=> { player.pause(); stopAnimation(); previewTimer=null; }, ms);
}

export function bindPlayerAnimation(){
  player.addEventListener('play', startAnimation);
  player.addEventListener('pause', stopAnimation);
  player.addEventListener('seeked', () => {});
}

// Ensure audio playback is unlocked on user interaction (for browsers with autoplay policies)
export function ensureUserGestureUnlock(){
  const onFirstGesture = async () => {
    document.removeEventListener('pointerdown', onFirstGesture);
    document.removeEventListener('keydown', onFirstGesture);
    try {
      const prevMuted = player.muted; const prevVol = player.volume;
      player.muted = true;
      // Try a brief play/pause to unlock
      await player.play().catch(()=>{});
      player.pause();
      player.muted = prevMuted; player.volume = prevVol;
    } catch {}
  };
  document.addEventListener('pointerdown', onFirstGesture);
  document.addEventListener('keydown', onFirstGesture);
}

export { player };


