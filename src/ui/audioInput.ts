import { $ } from '../utils/dom';
import { store } from '../state/store';
import { decodePeaksFromFile } from '../audio/peaks';
import { setViewport } from '../audio/waveform';

const audioFile = $('audioFile') as HTMLInputElement;
const audioName = $('audioName') as HTMLSpanElement;
const player = $('player') as HTMLAudioElement;

let objectUrl: string | null = null;

export function bindAudioInput(){
  audioFile.addEventListener('change', async (e)=>{
    const s = store.activeSet(); const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(f); player.src = objectUrl; s.audio.name = f.name; audioName.textContent = f.name; await decodePeaksFromFile(f);
    const q = s.questions[store.currentQ-1]; if (!(q.audioEnd > q.audioStart)){ q.audioStart = 0; q.audioEnd = s.audio.duration; q.stopAt = q.audioEnd; }
    setViewport(0, s.audio.duration); store.persistLocal();
  });
}


