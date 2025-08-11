import { isTyping } from '../utils/dom';
import { store } from '../state/store';
import { quickPreviewSelection, player } from '../audio/player';
import { setViewport, startAnimation, stopAnimation } from '../audio/waveform';
import { switchQuestion } from './sets';

export function bindKeyboard(){
  document.addEventListener('keydown', (e)=>{
    if (isTyping()) return;
    if (e.code === 'Space' && e.shiftKey){ e.preventDefault(); quickPreviewSelection(); return; }
    if (e.code === 'Space'){ e.preventDefault(); if (player.paused) { player.play(); startAnimation(); } else { player.pause(); stopAnimation(); } return; }
    if (e.code === 'Enter'){ e.preventDefault(); quickPreviewSelection(); return; }
    if (e.key.toLowerCase() === 'z'){ const s = store.activeSet(); e.preventDefault(); setViewport(0, s.audio.duration || 0); return; }
    if (e.key >= '1' && e.key <= '9'){ const idx = parseInt(e.key, 10); const s = store.activeSet(); if (idx <= s.numQuestions){ e.preventDefault(); switchQuestion(idx); } }
  });
}


