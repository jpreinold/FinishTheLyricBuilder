import { store } from '../state/store';
import { fmt } from '../utils/number';
import { $ } from '../utils/dom';

const audioDur = $('audioDur') as HTMLSpanElement;

export async function decodePeaksFromFile(file: File){
  const s = store.activeSet();
  const arrBuf = await file.arrayBuffer();
  const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
  const audioBuf: AudioBuffer = await new Promise((resolve, reject) => ac.decodeAudioData(arrBuf, resolve, reject));
  s.audio.duration = audioBuf.duration; s.audio.sr = audioBuf.sampleRate;
  const bins = Math.min(4000, Math.max(1000, Math.floor(audioBuf.duration * 100)));
  const step = Math.floor(audioBuf.length / bins) || 1; const chs = audioBuf.numberOfChannels; const peaks = new Float32Array(bins);
  for (let i=0;i<bins;i++){
    const start = i*step; const end = Math.min(audioBuf.length, start + step);
    let maxv = 0; for (let ch=0; ch<chs; ch++){
      const data = audioBuf.getChannelData(ch);
      for (let j=start;j<end;j++){ const v = Math.abs(data[j]); if (v>maxv) maxv=v; }
    }
    peaks[i] = maxv;
  }
  s.audio.peaks = peaks; if (!s.viewport || s.viewport.end <= s.viewport.start) { s.viewport.start = 0; s.viewport.end = s.audio.duration; }
  audioDur.textContent = fmt(s.audio.duration);
}


