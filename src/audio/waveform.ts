import { $, } from '../utils/dom';
import { clamp, fmt } from '../utils/number';
import { store } from '../state/store';

const waveCanvas = $('waveCanvas') as HTMLCanvasElement;
const player = $('player') as HTMLAudioElement;
const stopSlider = $('stopSlider') as HTMLInputElement;
const stopLabel = $('stopLabel') as HTMLSpanElement;
const vpLabel = $('vpLabel') as HTMLSpanElement;
const resetZoom = $('resetZoom') as HTMLButtonElement;

const ctx = waveCanvas.getContext('2d')!;
const segLabel = $('segLabel') as HTMLSpanElement;
let raf: number | null = null;
let dragMode: 'left'|'right'|'marquee'|'stop'|'pendingClick'|null = null;
let dragStartX = 0;
let marqueeT0 = 0;

export function resizeCanvas(){
  const r = waveCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  waveCanvas.width = Math.floor(r.width * dpr);
  waveCanvas.height = Math.floor(r.height * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  drawWave();
}

export function setViewport(start: number, end: number){
  const s = store.activeSet();
  const dur = s.audio.duration || 0;
  start = clamp(start, 0, dur);
  end = clamp(end, start, dur);
  s.viewport.start = start;
  s.viewport.end = end;
  vpLabel.textContent = `${fmt(s.viewport.start)}–${fmt(s.viewport.end)}`;
  drawWave();
}

function timeToX(t: number){ const s = store.activeSet(); const { start, end } = s.viewport; const w = waveCanvas.getBoundingClientRect().width; const ratio = (t - start) / (end - start); return ratio * w; }
function xToTime(x: number){ const s = store.activeSet(); const { start, end } = s.viewport; const w = waveCanvas.getBoundingClientRect().width; const t = start + (x / w) * (end - start); return clamp(t, start, end); }

function relX(evt: MouseEvent){
  const rect = waveCanvas.getBoundingClientRect();
  const raw = (evt as any).offsetX != null ? (evt as any).offsetX as number : (evt.clientX - rect.left);
  return Math.max(0, Math.min(rect.width, raw));
}

export function drawWave(){
  const s = store.activeSet(); const rect = waveCanvas.getBoundingClientRect(); const w = rect.width; const h = rect.height; ctx.clearRect(0,0,w,h);
  ctx.fillStyle = '#0f132b'; ctx.fillRect(0,0,w,h);
  if (!s.audio.peaks || !s.audio.duration) return;
  const peaks = s.audio.peaks; const bins = peaks.length; const { start, end } = s.viewport; const dur = s.audio.duration;
  ctx.strokeStyle = '#6aa3ff'; ctx.beginPath();
  for (let x=0; x<w; x++){
    const t = start + (x/w)*(end-start); const idx = Math.min(bins-1, Math.max(0, Math.floor((t/dur)*bins))); const amp = peaks[idx];
    const y = (1-amp) * h*0.5; const y2 = (1+amp) * h*0.5; ctx.moveTo(x, y); ctx.lineTo(x, y2);
  }
  ctx.stroke();
  const q = s.questions[store.currentQ-1]; const sx = timeToX(q.audioStart); const ex = timeToX(q.audioEnd);
  ctx.fillStyle = '#2d72ff33'; ctx.fillRect(sx, 0, Math.max(0, ex - sx), h);
  ctx.fillStyle = '#2d72ff'; drawHandle(sx, h); drawHandle(ex, h);
  const stopX = timeToX(q.stopAt || q.audioEnd); ctx.strokeStyle = '#ffcb6b'; ctx.beginPath(); ctx.moveTo(stopX+0.5, 0); ctx.lineTo(stopX+0.5, h); ctx.stroke();
  const ph = timeToX(player.currentTime || 0); ctx.strokeStyle = '#ff6b6b'; ctx.beginPath(); ctx.moveTo(ph+0.5, 0); ctx.lineTo(ph+0.5, h); ctx.stroke();
  updateSegLabel();
}

function drawHandle(x: number, h: number){ const w = 8; ctx.fillRect(x- w/2, 0, w, h); }

export function startAnimation(){ if (raf) cancelAnimationFrame(raf); const tick = () => { drawWave(); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
export function stopAnimation(){ if (raf) cancelAnimationFrame(raf); raf = null; }

export function bindWaveformInteractions(){
  waveCanvas.addEventListener('mousedown', (e)=>{
    const s = store.activeSet(); if (e.button !== 0) return; const q = s.questions[store.currentQ-1]; const x = relX(e); const t = xToTime(x);
    const sx = timeToX(q.audioStart); const ex = timeToX(q.audioEnd); const stopX = timeToX(q.stopAt || q.audioEnd); const near = (a:number,b:number,th=8)=> Math.abs(a-b) <= th;
    if (near(x, sx)) dragMode = 'left'; else if (near(x, ex)) dragMode = 'right'; else if (near(x, stopX)) dragMode = 'stop'; else { dragMode = 'pendingClick'; marqueeT0 = t; }
    dragStartX = x; drawWave();
  });
  waveCanvas.addEventListener('contextmenu', (e)=>{
    e.preventDefault(); const s = store.activeSet(); const q = s.questions[store.currentQ-1]; const x = relX(e as any);
    const t = xToTime(x);
    q.stopAt = clamp(t, q.audioStart, q.audioEnd); stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt);
    q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); drawWave(); store.persistLocal();
  });
  window.addEventListener('mousemove', (e)=>{
    if (!dragMode) return; const s = store.activeSet(); const q = s.questions[store.currentQ-1]; const x = relX(e as any); const t = xToTime(x);
    if (dragMode === 'pendingClick'){ if (Math.abs(x - dragStartX) > 4){ dragMode = 'marquee'; q.audioStart = Math.min(marqueeT0, t); q.audioEnd = Math.max(marqueeT0, t); q.stopAt = q.audioEnd; stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); drawWave(); } return; }
    if (dragMode === 'left'){ q.audioStart = clamp(t, s.viewport.start, q.audioEnd); }
    else if (dragMode === 'right'){ q.audioEnd = clamp(t, q.audioStart, s.viewport.end); }
    else if (dragMode === 'stop'){ q.stopAt = clamp(t, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); }
    else if (dragMode === 'marquee'){ q.audioStart = Math.min(marqueeT0, t); q.audioEnd = Math.max(marqueeT0, t); q.stopAt = q.audioEnd; stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); }
    stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); drawWave();
  });
  window.addEventListener('mouseup', (e)=>{
    if (!dragMode) return; const mode = dragMode; dragMode = null; if (mode === 'pendingClick'){ const x = relX(e as any); const t = xToTime(x); player.currentTime = t; drawWave(); } store.persistLocal();
  });
  waveCanvas.addEventListener('wheel', (evt)=>{
    const s = store.activeSet(); if (!s || !s.audio.duration) return; if (!(evt.shiftKey || evt.altKey)) return; evt.preventDefault(); const dur = s.audio.duration; let { start:vs, end:ve } = s.viewport; const vpLen = ve - vs; const x = relX(evt as any); const centerT = xToTime(x);
    if (evt.shiftKey){ const dir = Math.sign(evt.deltaY); const factor = dir > 0 ? 1.15 : 1/1.15; const newLen = clamp(vpLen * factor, Math.min(0.1, dur/1000), dur); const start = clamp(centerT - newLen/2, 0, dur - newLen); const end = start + newLen; setViewport(start, end); }
    else if (evt.altKey){ const pan = vpLen * 0.1 * Math.sign(evt.deltaY); const start = clamp(vs + pan, 0, dur - vpLen); const end = start + vpLen; setViewport(start, end); }
  }, { passive:false as any });
  resetZoom.addEventListener('click', ()=> { const s = store.activeSet(); setViewport(0, s.audio.duration || 0); });
  stopSlider.addEventListener('input', ()=>{ const s = store.activeSet(); const q = s.questions[store.currentQ-1]; q.stopAt = clamp(+stopSlider.value, q.audioStart, q.audioEnd); stopLabel.textContent = fmt(q.stopAt); stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); drawWave(); });
}

function updateSegLabel(){
  const s = store.activeSet(); const q = s.questions[store.currentQ-1];
  const part1 = `${fmt(q.audioStart)} → ${fmt(q.stopAt || q.audioEnd)}`;
  const part2 = q.stopAt && q.stopAt < q.audioEnd ? ` | ${fmt(q.stopAt)} → ${fmt(q.audioEnd)}` : '';
  segLabel.textContent = `${part1}${part2}`;
}


