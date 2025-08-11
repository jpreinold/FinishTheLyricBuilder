// Temporary single-module port of the original inline script.
// Behavior should be identical. We'll split by domain in subsequent edits.

import './bootstrap';

(() => {
  return;
  const $ = (id: string) => document.getElementById(id)!;
  const fmt = (s: number) => {
    if (!isFinite(s)) return '--:--';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2,'0');
    return `${m}:${sec}`;
  };
  const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
  const isTyping = () => {
    const t = document.activeElement?.tagName?.toLowerCase();
    const typ = document.activeElement?.getAttribute('type') || '';
    return t === 'textarea' || (t === 'input' && !['button','range'].includes(typ));
  };

  type Question = {
    id: number;
    audioStart: number;
    audioEnd: number;
    stopAt: number;
    phraseStart: number;
    phraseEnd: number;
    cutoffWords: number;
  };
  type Viewport = { start: number; end: number };
  type AudioMeta = { name: string | null; duration: number; peaks: Float32Array | null; sr: number };
  type SongSet = { id: string; name: string; audio: AudioMeta; lyrics: string; numQuestions: number; viewport: Viewport; questions: Question[] };
  type Project = { title: string; activeSetId: string | null; sets: SongSet[] };

  let project: Project = { title: 'My Quiz', activeSetId: null, sets: [] };

  function newSet(name='Set 1'): SongSet {
    return {
      id: crypto.randomUUID(),
      name,
      audio: { name: null, duration: 0, peaks: null, sr: 0 },
      lyrics: '',
      numQuestions: 5,
      viewport: { start: 0, end: 0 },
      questions: []
    };
  }

  function ensureQuestions(set: SongSet){
    const n = set.numQuestions;
    set.questions.length = n;
    for (let i=0;i<n;i++){
      if (!set.questions[i]) set.questions[i] = {
        id: i+1,
        audioStart: 0,
        audioEnd: 0,
        stopAt: 0,
        phraseStart: 0,
        phraseEnd: 0,
        cutoffWords: 0
      };
    }
  }

  function activeSet(){
    return project.sets.find(s => s.id === project.activeSetId)!;
  }

  function initIfEmpty(){
    if (!project.sets.length){
      const s = newSet('Set 1');
      ensureQuestions(s);
      project.sets.push(s);
      project.activeSetId = s.id;
    }
  }

  let currentQ = 1;
  let objectUrl: string | null = null;
  let previewTimer: number | null = null;
  let raf: number | null = null;

  const setSelect = $('setSelect') as HTMLSelectElement;
  const addSet = $('addSet') as HTMLButtonElement;
  const renameSetBtn = $('renameSet') as HTMLButtonElement;
  const deleteSetBtn = $('deleteSet') as HTMLButtonElement;
  const numQuestions = $('numQuestions') as HTMLInputElement;
  const applyN = $('applyN') as HTMLButtonElement;
  const qBar = $('qBar') as HTMLDivElement;
  const audioFile = $('audioFile') as HTMLInputElement;
  const audioName = $('audioName') as HTMLSpanElement;
  const audioDur = $('audioDur') as HTMLSpanElement;
  const player = $('player') as HTMLAudioElement;
  const segLabel = $('segLabel') as HTMLSpanElement;
  const previewAudio = $('previewAudio') as HTMLButtonElement;
  const resetZoom = $('resetZoom') as HTMLButtonElement;
  const vpLabel = $('vpLabel') as HTMLSpanElement;
  const waveWrap = $('waveWrap') as HTMLDivElement;
  const waveCanvas = $('waveCanvas') as HTMLCanvasElement;
  const ctx = waveCanvas.getContext('2d')!;
  const stopSlider = $('stopSlider') as HTMLInputElement;
  const stopLabel = $('stopLabel') as HTMLSpanElement;
  const lyrics = $('lyrics') as HTMLTextAreaElement;
  const selFrom = $('selFrom') as HTMLSpanElement;
  const selTo = $('selTo') as HTMLSpanElement;
  const selLen = $('selLen') as HTMLSpanElement;
  const selWords = $('selWords') as HTMLSpanElement;
  const useSelection = $('useSelection') as HTMLButtonElement;
  const cutoffRange = $('cutoffRange') as HTMLInputElement;
  const cutWords = $('cutWords') as HTMLSpanElement;
  const maskedPreview = $('maskedPreview') as HTMLDivElement;
  const fullPhrase = $('fullPhrase') as HTMLDivElement;
  const saveBtn = $('saveQuestion') as HTMLButtonElement;
  const saveJSON = $('save') as HTMLButtonElement;
  const loadJSON = $('load') as HTMLButtonElement;
  const loadFile = $('loadFile') as HTMLInputElement;
  const clearAll = $('clearAll') as HTMLButtonElement;
  const stage = $('stage') as HTMLCanvasElement;
  const stageCtx = stage.getContext('2d')!;
  const buildShowBtn = $('buildShow') as HTMLButtonElement;
  const previewShowBtn = $('previewShow') as HTMLButtonElement;
  const exportShowBtn = $('exportShow') as HTMLButtonElement;
  const titleText = $('titleText') as HTMLInputElement;
  const titleDur = $('titleDur') as HTMLInputElement;
  const promptText = $('promptText') as HTMLInputElement;
  const qIntroDur = $('qIntroDur') as HTMLInputElement;
  const outroText = $('outroText') as HTMLInputElement;
  const outroDur = $('outroDur') as HTMLInputElement;
  const exportHint = $('exportHint') as HTMLSpanElement;

  function persistLocal(){ localStorage.setItem('ftl_builder_v3', JSON.stringify(project)); }
  function loadLocal(){
    const raw = localStorage.getItem('ftl_builder_v3');
    if (!raw) return;
    try { const obj = JSON.parse(raw); if (obj && obj.sets) project = obj; } catch {}
  }

  function buildSetSelect(){
    setSelect.innerHTML = '';
    for (const s of project.sets){
      const opt = document.createElement('option');
      opt.value = s.id; opt.textContent = s.name;
      if (s.id === project.activeSetId) opt.selected = true;
      setSelect.appendChild(opt);
    }
  }

  function buildQBar(){
    qBar.innerHTML = '';
    const s = activeSet(); if (!s) return;
    for (let i=1;i<=s.numQuestions;i++){
      const b = document.createElement('button');
      b.textContent = 'Q'+i;
      b.className = 'qbtn' + (i===currentQ ? ' active':'' );
      b.addEventListener('click', ()=> switchQuestion(i));
      qBar.appendChild(b);
    }
  }

  function switchQuestion(i: number){
    saveCurrentToState();
    currentQ = i; buildQBar(); loadQuestionToUI(); persistLocal();
  }

  function setViewport(start: number, end: number){
    const s = activeSet(); if (!s) return;
    const dur = s.audio.duration || 0;
    start = clamp(start, 0, dur); end = clamp(end, start, dur);
    s.viewport.start = start; s.viewport.end = end;
    updateVpLabel(); drawWave();
  }
  function updateVpLabel(){ const s = activeSet(); if (!s) return; vpLabel.textContent = `${fmt(s.viewport.start)}–${fmt(s.viewport.end)}`; }

  function loadQuestionToUI(){
    const s = activeSet(); if (!s) return; const q = s.questions[currentQ-1];
    if (s.audio.duration){
      if (!isFinite(s.viewport.start) || !isFinite(s.viewport.end) || s.viewport.end <= s.viewport.start){ setViewport(0, s.audio.duration); }
      else { setViewport(s.viewport.start, s.viewport.end); }
    }
    audioName.textContent = s.audio.name || 'No audio';
    audioDur.textContent = fmt(s.audio.duration || 0);
    stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd);
    if (!q.stopAt) q.stopAt = q.audioEnd;
    stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt);
    q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd);
    stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt);
    updateSegLabel(); drawWave();
    lyrics.value = s.lyrics || '';
    updateSelectionDisplay(q.phraseStart, q.phraseEnd);
    const info = phraseWordInfo();
    cutoffRange.max = String(info.count);
    cutoffRange.value = String(Math.min(q.cutoffWords, info.count));
    cutWords.textContent = cutoffRange.value;
    updatePreviews();
  }

  function updateSegLabel(){
    const s = activeSet(); if (!s) return; const q = s.questions[currentQ-1];
    const part1 = `${fmt(q.audioStart)} → ${fmt(q.stopAt || q.audioEnd)}`;
    const part2 = q.stopAt && q.stopAt < q.audioEnd ? ` | ${fmt(q.stopAt)} → ${fmt(q.audioEnd)}` : '';
    segLabel.textContent = `${part1}${part2}`;
  }

  function updateSelectionDisplay(from: number, to: number){
    if (to < from) [from, to] = [to, from];
    selFrom.textContent = isFinite(from) ? String(from) : '—';
    selTo.textContent = isFinite(to) ? String(to) : '—';
    selLen.textContent = isFinite(from)&&isFinite(to) ? String(Math.max(0, to - from)) : '0';
    selWords.textContent = String(phraseWordInfo().count);
  }

  function phraseWordInfo(){
    const s = activeSet(); if (!s) return {count:0, ends:[], phrase:''};
    const q = s.questions[currentQ-1];
    const text = s.lyrics || '';
    const from = q.phraseStart, to = q.phraseEnd;
    if (!text || to <= from) return {count:0, ends:[], phrase:''};
    const phrase = text.slice(from, to);
    const ends: number[] = [];
    const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9’'-]+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(phrase)) !== null){ ends.push(m.index + m[0].length); }
    return {count: ends.length, ends, phrase};
  }

  function updatePreviews(){
    const s = activeSet(); if (!s) return; const q = s.questions[currentQ-1];
    const text = s.lyrics || ''; const from = q.phraseStart, to = q.phraseEnd;
    if (!text || to <= from){ maskedPreview.textContent = '—'; fullPhrase.textContent = '—'; return; }
    const { first, rest } = splitPhraseForQ(s, q);
    maskedPreview.textContent = first + (rest.length ? ' ____' : '');
    fullPhrase.textContent = first + ' | ' + rest;
  }

  function splitPhraseForQ(set: SongSet, q: Question){
    const text = set.lyrics || ''; const from = q.phraseStart, to = q.phraseEnd; const phrase = text.slice(from, to);
    const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9’'-]+/g; const ends: number[] = []; let m: RegExpExecArray | null; while((m=re.exec(phrase))!==null){ ends.push(m.index+m[0].length); }
    const cutIdx = clamp(q.cutoffWords, 0, ends.length); const cutChar = cutIdx === 0 ? 0 : ends[cutIdx-1];
    return { first: phrase.slice(0, cutChar), rest: phrase.slice(cutChar), phrase };
  }

  function resizeCanvas(){
    const r = waveWrap.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
    waveCanvas.width = Math.floor(r.width * dpr); waveCanvas.height = Math.floor(r.height * dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0); drawWave();
  }
  window.addEventListener('resize', resizeCanvas);

  async function decodePeaksFromFile(file: File){
    const s = activeSet(); if (!s) return;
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
    s.audio.peaks = peaks; if (!s.viewport || s.viewport.end <= s.viewport.start) setViewport(0, s.audio.duration);
    audioDur.textContent = fmt(s.audio.duration); drawWave();
  }

  function timeToX(t: number){ const s = activeSet(); if (!s) return 0; const { start, end } = s.viewport; const w = waveCanvas.clientWidth; const ratio = (t - start) / (end - start); return ratio * w; }
  function xToTime(x: number){ const s = activeSet(); if (!s) return 0; const { start, end } = s.viewport; const w = waveCanvas.clientWidth; const t = start + (x / w) * (end - start); return clamp(t, start, end); }

  function drawWave(){
    const s = activeSet(); if (!s) return; const w = waveCanvas.clientWidth; const h = waveCanvas.clientHeight; ctx.clearRect(0,0,w,h);
    ctx.fillStyle = '#0f132b'; ctx.fillRect(0,0,w,h);
    if (!s.audio.peaks || !s.audio.duration) return;
    const peaks = s.audio.peaks; const bins = peaks.length; const { start, end } = s.viewport; const dur = s.audio.duration;
    ctx.strokeStyle = '#6aa3ff'; ctx.beginPath();
    for (let x=0; x<w; x++){
      const t = start + (x/w)*(end-start); const idx = Math.min(bins-1, Math.max(0, Math.floor((t/dur)*bins))); const amp = peaks[idx];
      const y = (1-amp) * h*0.5; const y2 = (1+amp) * h*0.5; ctx.moveTo(x, y); ctx.lineTo(x, y2);
    }
    ctx.stroke();
    const q = activeSet().questions[currentQ-1]; const sx = timeToX(q.audioStart); const ex = timeToX(q.audioEnd);
    ctx.fillStyle = '#2d72ff33'; ctx.fillRect(sx, 0, Math.max(0, ex - sx), h);
    ctx.fillStyle = '#2d72ff'; drawHandle(sx, h); drawHandle(ex, h);
    const stopX = timeToX(q.stopAt || q.audioEnd); ctx.strokeStyle = '#ffcb6b'; ctx.beginPath(); ctx.moveTo(stopX+0.5, 0); ctx.lineTo(stopX+0.5, h); ctx.stroke();
    const ph = timeToX(player.currentTime || 0); ctx.strokeStyle = '#ff6b6b'; ctx.beginPath(); ctx.moveTo(ph+0.5, 0); ctx.lineTo(ph+0.5, h); ctx.stroke();
  }

  function drawHandle(x: number, h: number){ const w = 8; ctx.fillRect(x- w/2, 0, w, h); }

  function startAnimation(){ if (raf) cancelAnimationFrame(raf); const tick = () => { drawWave(); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
  function stopAnimation(){ if (raf) cancelAnimationFrame(raf); raf = null; }

  let dragMode: 'left'|'right'|'marquee'|'stop'|'pendingClick'|null = null; let dragStartX = 0; let marqueeT0 = 0;
  waveCanvas.addEventListener('mousedown', (e)=>{
    const s = activeSet(); if (!s) return; if (e.button !== 0) return; const q = s.questions[currentQ-1]; const rect = waveCanvas.getBoundingClientRect(); const x = e.clientX - rect.left; const t = xToTime(x);
    const sx = timeToX(q.audioStart); const ex = timeToX(q.audioEnd); const stopX = timeToX(q.stopAt || q.audioEnd); const near = (a:number,b:number,th=8)=> Math.abs(a-b) <= th;
    if (near(x, sx)) dragMode = 'left'; else if (near(x, ex)) dragMode = 'right'; else if (near(x, stopX)) dragMode = 'stop'; else { dragMode = 'pendingClick'; marqueeT0 = t; }
    dragStartX = x; drawWave();
  });
  waveCanvas.addEventListener('contextmenu', (e)=>{
    const s = activeSet(); if (!s) return; e.preventDefault(); const q = s.questions[currentQ-1]; const rect = waveCanvas.getBoundingClientRect(); const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left)); const t = xToTime(x);
    q.stopAt = clamp(t, q.audioStart, q.audioEnd); stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt);
    q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); updateSegLabel(); drawWave(); persistLocal();
  });
  window.addEventListener('mousemove', (e)=>{
    if (!dragMode) return; const s = activeSet(); if (!s) return; const q = s.questions[currentQ-1]; const rect = waveCanvas.getBoundingClientRect(); const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left)); const t = xToTime(x);
    if (dragMode === 'pendingClick'){
      if (Math.abs(x - dragStartX) > 4){ dragMode = 'marquee'; q.audioStart = Math.min(marqueeT0, t); q.audioEnd = Math.max(marqueeT0, t); q.stopAt = q.audioEnd; stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); updateSegLabel(); drawWave(); }
      return;
    }
    if (dragMode === 'left'){ q.audioStart = clamp(t, s.viewport.start, q.audioEnd); }
    else if (dragMode === 'right'){ q.audioEnd = clamp(t, q.audioStart, s.viewport.end); }
    else if (dragMode === 'stop'){ q.stopAt = clamp(t, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); }
    else if (dragMode === 'marquee'){ q.audioStart = Math.min(marqueeT0, t); q.audioEnd = Math.max(marqueeT0, t); q.stopAt = q.audioEnd; stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); }
    stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); updateSegLabel(); drawWave();
  });
  window.addEventListener('mouseup', (e)=>{
    if (!dragMode) return; const mode = dragMode; dragMode = null; if (mode === 'pendingClick'){ const rect = waveCanvas.getBoundingClientRect(); const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left)); const t = xToTime(x); player.currentTime = t; drawWave(); } persistLocal();
  });
  waveCanvas.addEventListener('wheel', (evt)=>{
    const s = activeSet(); if (!s || !s.audio.duration) return; if (!(evt.shiftKey || evt.altKey)) return; evt.preventDefault(); const dur = s.audio.duration; let { start:vs, end:ve } = s.viewport; const vpLen = ve - vs; const rect = waveCanvas.getBoundingClientRect(); const x = Math.max(0, Math.min(rect.width, evt.clientX - rect.left)); const centerT = xToTime(x);
    if (evt.shiftKey){ const dir = Math.sign(evt.deltaY); const factor = dir > 0 ? 1.15 : 1/1.15; const newLen = clamp(vpLen * factor, Math.min(0.1, dur/1000), dur); const start = clamp(centerT - newLen/2, 0, dur - newLen); const end = start + newLen; setViewport(start, end); }
    else if (evt.altKey){ const pan = vpLen * 0.1 * Math.sign(evt.deltaY); const start = clamp(vs + pan, 0, dur - vpLen); const end = start + vpLen; setViewport(start, end); }
  }, { passive:false as any });
  resetZoom.addEventListener('click', ()=> { const s = activeSet(); if (!s) return; setViewport(0, s.audio.duration || 0); });
  stopSlider.addEventListener('input', ()=>{ const s = activeSet(); if (!s) return; const q = s.questions[currentQ-1]; q.stopAt = clamp(+stopSlider.value, q.audioStart, q.audioEnd); stopLabel.textContent = fmt(q.stopAt); stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); updateSegLabel(); drawWave(); });

  previewAudio.addEventListener('click', quickPreviewSelection);
  function quickPreviewSelection(){
    const s = activeSet(); if (!s) return; const q = s.questions[currentQ-1]; const stopAt = q.stopAt || q.audioEnd; if (!isFinite(q.audioStart) || !isFinite(stopAt) || stopAt <= q.audioStart) return; if (previewTimer){ clearTimeout(previewTimer); previewTimer = null; }
    player.currentTime = q.audioStart; player.play(); startAnimation(); const ms = Math.max(0, (stopAt - q.audioStart) * 1000); previewTimer = window.setTimeout(()=> { player.pause(); stopAnimation(); previewTimer=null; }, ms);
  }
  player.addEventListener('play', startAnimation); player.addEventListener('pause', stopAnimation); player.addEventListener('seeked', drawWave);

  lyrics.addEventListener('select', ()=>{ const from = lyrics.selectionStart ?? 0; const to = lyrics.selectionEnd ?? 0; updateSelectionDisplay(from, to); });
  lyrics.addEventListener('input', ()=>{ const s = activeSet(); if (!s) return; s.lyrics = lyrics.value; persistLocal(); updateSelectionDisplay(s.questions[currentQ-1].phraseStart, s.questions[currentQ-1].phraseEnd); updatePreviews(); });
  useSelection.addEventListener('click', ()=>{ const s = activeSet(); if (!s) return; let from = lyrics.selectionStart ?? 0; let to = lyrics.selectionEnd ?? 0; if (to < from) [from, to] = [to, from]; if (to === from) return; const q = s.questions[currentQ-1]; q.phraseStart = from; q.phraseEnd = to; q.cutoffWords = 0; const info = phraseWordInfo(); cutoffRange.max = String(info.count); cutoffRange.value = '0'; cutWords.textContent = '0'; updateSelectionDisplay(from, to); updatePreviews(); persistLocal(); });
  cutoffRange.addEventListener('input', ()=>{ const s = activeSet(); if (!s) return; const q = s.questions[currentQ-1]; q.cutoffWords = +cutoffRange.value; cutWords.textContent = String(q.cutoffWords); updatePreviews(); });

  setSelect.addEventListener('change', ()=>{ saveCurrentToState(); project.activeSetId = setSelect.value; currentQ = 1; buildQBar(); loadQuestionToUI(); persistLocal(); });
  addSet.addEventListener('click', ()=>{ const base = 'Set '; const snew = newSet(base + (project.sets.length + 1)); ensureQuestions(snew); project.sets.push(snew); project.activeSetId = snew.id; buildSetSelect(); currentQ = 1; buildQBar(); loadQuestionToUI(); persistLocal(); });
  renameSetBtn.addEventListener('click', ()=>{ const s = activeSet(); if (!s) return; const name = prompt('Rename set:', s.name); if (name && name.trim()){ s.name = name.trim(); buildSetSelect(); persistLocal(); } });
  deleteSetBtn.addEventListener('click', ()=>{ if (project.sets.length <= 1){ alert('Need at least one set.'); return; } const s = activeSet(); if (!s) return; if (!confirm(`Delete "${s.name}"?`)) return; project.sets = project.sets.filter(x => x.id !== s.id); project.activeSetId = project.sets[0].id; currentQ = 1; buildSetSelect(); buildQBar(); loadQuestionToUI(); persistLocal(); });
  applyN.addEventListener('click', ()=>{ const s = activeSet(); if (!s) return; const n = clamp(+numQuestions.value || 1, 1, 100); s.numQuestions = n; ensureQuestions(s); if (currentQ > n) currentQ = n; buildQBar(); loadQuestionToUI(); persistLocal(); });
  function saveCurrentToState(){ const s = activeSet(); if (!s) return; s.lyrics = lyrics.value || ''; }
  saveBtn.addEventListener('click', ()=>{ saveCurrentToState(); persistLocal(); });

  function buildManifest(){
    const s = activeSet(); if (!s) return null; const slides: any[] = []; const W = stage.width, H = stage.height, FPS = 30; slides.push({type:'title', duration:+titleDur.value||5, text:titleText.value});
    for (let i=0;i<s.numQuestions;i++){ const q = s.questions[i]; const dur1 = Math.max(0, (q.stopAt||q.audioEnd) - q.audioStart); const dur2 = Math.max(0, q.audioEnd - (q.stopAt||q.audioEnd)); const {first, rest} = splitPhraseForQ(s, q); slides.push({type:'q-intro', duration:+qIntroDur.value||5, qnum:i+1}); slides.push({type:'q-part1', duration:dur1, qnum:i+1, text:first, audio:{start:q.audioStart, end:q.stopAt||q.audioEnd}}); slides.push({type:'q-gap', duration:dur2, qnum:i+1, text:promptText.value}); slides.push({type:'q-part2', duration:dur2, qnum:i+1, text:rest, audio:{start:q.stopAt||q.audioEnd, end:q.audioEnd}}); }
    slides.push({type:'outro', duration:+outroDur.value||5, text:outroText.value}); return {width:W, height:H, fps:FPS, slides};
  }

  function drawSlide(slide: any, progress=0){
    const w = stage.width, h = stage.height; stageCtx.fillStyle = '#0e1122'; stageCtx.fillRect(0,0,w,h); stageCtx.fillStyle = '#2d72ff'; stageCtx.fillRect(0,0,w,8); stageCtx.fillStyle = '#e9ecf1'; stageCtx.textAlign = 'center'; stageCtx.textBaseline = 'middle';
    const big = (txt: string, y: number) => { stageCtx.font = 'bold 64px system-ui'; stageCtx.fillText(txt, w/2, y); };
    const mid = (txt: string, y: number) => { stageCtx.font = 'bold 40px system-ui'; stageCtx.fillText(txt, w/2, y); };
    const body = (txt: string, y: number) => { stageCtx.font = '32px system-ui'; stageCtx.fillText(txt, w/2, y); };
    if (slide.type==='title') { big(slide.text, h/2); }
    else if (slide.type==='outro') { big(slide.text, h/2); }
    else if (slide.type==='q-intro') { mid(`Question ${slide.qnum}`, h/2); }
    else if (slide.type==='q-part1') { body(slide.text || '', h/2); }
    else if (slide.type==='q-gap') { body(slide.text || 'Finish the lyric!', h/2); }
    else if (slide.type==='q-part2') { body(slide.text || '', h/2); }
    stageCtx.fillStyle = '#3a3f64'; stageCtx.fillRect(w*0.1, h*0.9, w*0.8, 12); stageCtx.fillStyle = '#6aa3ff'; stageCtx.fillRect(w*0.1, h*0.9, w*0.8*clamp(progress,0,1), 12);
  }

  async function runShow({slides, fps}: any, {record=false, filename='show'}: {record?: boolean; filename?: string} = {}){
    if (!slides || !slides.length){ alert('Build the show first.'); return; }
    exportHint.textContent='';
    let recorder: MediaRecorder | null = null; const chunks: BlobPart[] = []; let combinedStream: MediaStream | null = null;
    if (record){
      const canvasStream = (stage as any).captureStream(fps||30) as MediaStream;
      const audioStream = (player as any).captureStream ? (player as any).captureStream() : null;
      if (audioStream && audioStream.getAudioTracks().length){ combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioStream.getAudioTracks()]); }
      else { combinedStream = canvasStream; exportHint.textContent = 'Note: audio capture not supported; exporting silent video.'; }
      const preferMp4 = 'video/mp4;codecs=h264,aac'; const preferWebm = 'video/webm;codecs=vp9,opus'; const mimeType = (window as any).MediaRecorder?.isTypeSupported(preferMp4) ? preferMp4 : ((window as any).MediaRecorder?.isTypeSupported(preferWebm) ? preferWebm : '');
      if (!mimeType){ alert('MediaRecorder not supported in this browser.'); return; }
      recorder = new MediaRecorder(combinedStream!, {mimeType});
      recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      recorder.onstop = ()=>{ const blob = new Blob(chunks, {type:mimeType}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename + (mimeType.includes('mp4')?'.mp4':'.webm'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=> URL.revokeObjectURL(url), 30000); };
      recorder.start();
    }
    for (const slide of slides){
      const dur = Math.max(0, slide.duration||0); const startT = performance.now();
      if (slide.audio){ player.currentTime = slide.audio.start; await player.play(); } else { if (!record) player.pause(); }
      await new Promise<void>(res=>{ const tick=()=>{ const t = performance.now(); const prog = dur? (t-startT)/ (dur*1000) : 1; drawSlide(slide, prog); if (prog>=1){ if (slide.audio){ player.pause(); } res(); } else { requestAnimationFrame(tick); } }; tick(); });
    }
    if (record){ await new Promise(r=> setTimeout(r, 200)); (recorder as MediaRecorder).stop(); }
  }

  buildShowBtn.addEventListener('click', ()=>{ const manifest = buildManifest(); if (!manifest) return; console.groupCollapsed('Show manifest'); console.log(manifest); console.groupEnd(); drawSlide({type:'title', text:titleText.value, duration:+titleDur.value||5}, 0); });
  previewShowBtn.addEventListener('click', async ()=>{ const manifest = buildManifest(); if (!manifest) return; await runShow(manifest, {record:false}); });
  exportShowBtn.addEventListener('click', async ()=>{ const manifest = buildManifest(); if (!manifest) return; await runShow(manifest, {record:true, filename:(project.title||'finish-the-lyric')}); });

  saveJSON.addEventListener('click', ()=>{ saveCurrentToState(); const blob = new Blob([JSON.stringify(project, null, 2)], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = (project.title || 'quiz') + '.ftl.v3.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=> URL.revokeObjectURL(url), 2000); });
  loadJSON.addEventListener('click', ()=> loadFile.click());
  loadFile.addEventListener('change', (e)=>{ const input = e.target as HTMLInputElement; const f = input.files?.[0]; if (!f) return; const reader = new FileReader(); reader.onload = () => { try { const obj = JSON.parse(String(reader.result)); if (obj && obj.sets){ project = obj; initIfEmpty(); for (const s of project.sets) ensureQuestions(s); buildSetSelect(); currentQ = 1; buildQBar(); loadQuestionToUI(); persistLocal(); } else { alert('Invalid JSON: missing sets'); } } catch { alert('Invalid JSON'); } }; reader.readAsText(f); });
  clearAll.addEventListener('click', ()=>{ if (!confirm('Clear current project?')) return; localStorage.removeItem('ftl_builder_v3'); project = { title:'My Quiz', activeSetId:null, sets:[] }; initIfEmpty(); buildSetSelect(); currentQ=1; buildQBar(); loadQuestionToUI(); player.src = ''; audioName.textContent = 'No audio'; audioDur.textContent = '--:--'; });
  audioFile.addEventListener('change', async (e)=>{ const input = e.target as HTMLInputElement; const s = activeSet(); if (!s) return; const f = input.files?.[0]; if (!f) return; if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = URL.createObjectURL(f); player.src = objectUrl; s.audio.name = f.name; audioName.textContent = f.name; await decodePeaksFromFile(f); const q = s.questions[currentQ-1]; if (!(q.audioEnd > q.audioStart)){ q.audioStart = 0; q.audioEnd = s.audio.duration; q.stopAt = q.audioEnd; stopSlider.min = '0'; stopSlider.max = String(q.audioEnd); stopSlider.value = String(q.stopAt); stopLabel.textContent = fmt(q.stopAt); } setViewport(0, s.audio.duration); persistLocal(); });

  document.addEventListener('keydown', (e)=>{
    if (isTyping()) return; if (e.code === 'Space' && e.shiftKey){ e.preventDefault(); quickPreviewSelection(); return; }
    if (e.code === 'Space'){ e.preventDefault(); if (player.paused) { player.play(); startAnimation(); } else { player.pause(); stopAnimation(); } return; }
    if (e.code === 'Enter'){ e.preventDefault(); quickPreviewSelection(); return; }
    if (e.key.toLowerCase() === 'z'){ const s = activeSet(); if (!s) return; e.preventDefault(); setViewport(0, s.audio.duration || 0); return; }
    if (e.key >= '1' && e.key <= '9'){ const idx = parseInt(e.key, 10); const s = activeSet(); if (!s) return; if (idx <= s.numQuestions){ e.preventDefault(); switchQuestion(idx); } }
  });

  function runSelfTests(){
    console.groupCollapsed('FTL Builder self-tests');
    console.assert(!!document.getElementById('player'), 'audio#player exists');
    console.assert(!!(document.getElementById('waveCanvas') as HTMLCanvasElement).getContext('2d'), 'waveCanvas 2D context available');
    console.assert(!!stage.getContext('2d'), 'stage canvas exists for slides');
    const mf = buildManifest(); if (mf){ const s = activeSet(); const expectedPerQ = 4; const qCount = s.numQuestions; console.assert(mf.slides.length >= qCount*expectedPerQ + 2, 'manifest has title/outro and per-question slides'); }
    const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9’'-]+/g; const sample = "We’re fergalicious-def’ baby 123"; const words = sample.match(re) || []; console.assert(words.length >= 4, 'word regex finds words', words);
    console.assert(clamp(5,0,3)===3 && clamp(-1,0,3)===0, 'clamp works');
    const s = activeSet(); if (s && s.audio && s.audio.duration && s.viewport.end > s.viewport.start){ const t0 = (s.viewport.start + s.viewport.end) / 2; const x0 = timeToX(t0); const t1 = xToTime(x0); console.assert(Math.abs(t1 - t0) < 0.05, 'time<->x roundtrip within 50ms'); }
    console.groupEnd();
  }

  loadLocal(); initIfEmpty(); for (const s of project.sets) ensureQuestions(s); buildSetSelect();
  const s0 = activeSet(); const num = s0 ? s0.numQuestions : 5; (document.getElementById('numQuestions') as HTMLInputElement).value = String(num);
  buildQBar(); loadQuestionToUI(); resizeCanvas(); runSelfTests();
})();


