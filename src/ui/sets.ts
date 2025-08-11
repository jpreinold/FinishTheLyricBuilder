import { $, } from '../utils/dom';
import { clamp } from '../utils/number';
import { store } from '../state/store';
import { loadLyricsToUI } from '../lyrics/editor';
import { drawWave, setViewport } from '../audio/waveform';

const setSelect = $('setSelect') as HTMLSelectElement;
const addSetBtn = $('addSet') as HTMLButtonElement;
const renameSetBtn = $('renameSet') as HTMLButtonElement;
const deleteSetBtn = $('deleteSet') as HTMLButtonElement;
const qBar = $('qBar') as HTMLDivElement;
const numQuestions = $('numQuestions') as HTMLInputElement;
const applyN = $('applyN') as HTMLButtonElement;

export function buildSetSelect(){
  setSelect.innerHTML = '';
  for (const s of store.project.sets){
    const opt = document.createElement('option');
    opt.value = s.id; opt.textContent = s.name;
    if (s.id === store.project.activeSetId) opt.selected = true;
    setSelect.appendChild(opt);
  }
}

export function buildQBar(){
  qBar.innerHTML = '';
  const s = store.activeSet();
  for (let i=1;i<=s.numQuestions;i++){
    const b = document.createElement('button');
    b.textContent = 'Q'+i;
    b.className = 'qbtn' + (i===store.currentQ ? ' active':'' );
    b.addEventListener('click', ()=> switchQuestion(i));
    qBar.appendChild(b);
  }
}

export function switchQuestion(i: number){
  store.currentQ = i; buildQBar(); loadQuestionToUI(); store.persistLocal();
}

export function loadQuestionToUI(){
  const s = store.activeSet(); const q = s.questions[store.currentQ-1];
  if (s.audio.duration){ if (!isFinite(s.viewport.start) || !isFinite(s.viewport.end) || s.viewport.end <= s.viewport.start){ setViewport(0, s.audio.duration); } else { setViewport(s.viewport.start, s.viewport.end); } }
  const audioName = $('audioName') as HTMLSpanElement; const audioDur = $('audioDur') as HTMLSpanElement; audioName.textContent = s.audio.name || 'No audio';
  audioDur.textContent = (s.audio.duration||0).toString();
  const stopSlider = $('stopSlider') as HTMLInputElement; const stopLabel = $('stopLabel') as HTMLSpanElement; stopSlider.min = String(q.audioStart); stopSlider.max = String(q.audioEnd); if (!q.stopAt) q.stopAt = q.audioEnd; stopSlider.value = String(q.stopAt); stopLabel.textContent = (q.stopAt).toString(); q.stopAt = clamp(q.stopAt, q.audioStart, q.audioEnd); stopSlider.value = String(q.stopAt);
  drawWave(); loadLyricsToUI();
}

export function bindSetControls(){
  setSelect.addEventListener('change', ()=>{ store.project.activeSetId = setSelect.value; store.currentQ = 1; buildQBar(); loadQuestionToUI(); store.persistLocal(); });
  addSetBtn.addEventListener('click', ()=>{ const snew = store.newSet(`Set ${store.project.sets.length+1}`); store.ensureQuestions(snew); store.project.sets.push(snew); store.project.activeSetId = snew.id; buildSetSelect(); store.currentQ=1; buildQBar(); loadQuestionToUI(); store.persistLocal(); });
  renameSetBtn.addEventListener('click', ()=>{ const s = store.activeSet(); const name = prompt('Rename set:', s.name); if (name && name.trim()){ s.name = name.trim(); buildSetSelect(); store.persistLocal(); } });
  deleteSetBtn.addEventListener('click', ()=>{ if (store.project.sets.length <= 1){ alert('Need at least one set.'); return; } const s = store.activeSet(); if (!confirm(`Delete "${s.name}"?`)) return; store.project.sets = store.project.sets.filter(x => x.id !== s.id); store.project.activeSetId = store.project.sets[0].id; store.currentQ = 1; buildSetSelect(); buildQBar(); loadQuestionToUI(); store.persistLocal(); });
  applyN.addEventListener('click', ()=>{ const s = store.activeSet(); const n = clamp(+numQuestions.value || 1, 1, 100); s.numQuestions = n; store.ensureQuestions(s); if (store.currentQ > n) store.currentQ = n; buildQBar(); loadQuestionToUI(); store.persistLocal(); });
}


