import { $, isTyping } from '../utils/dom';
import { clamp } from '../utils/number';
import { store } from '../state/store';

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

export function phraseWordInfo(){
  const s = store.activeSet(); const q = s.questions[store.currentQ-1]; const text = s.lyrics || ''; const from = q.phraseStart, to = q.phraseEnd; if (!text || to <= from) return {count:0, ends:[], phrase:''};
  const phrase = text.slice(from, to); const ends: number[] = []; const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9’'-]+/g; let m: RegExpExecArray | null; while ((m = re.exec(phrase)) !== null){ ends.push(m.index + m[0].length); } return {count: ends.length, ends, phrase};
}

function splitPhraseForQ(){
  const s = store.activeSet(); const q = s.questions[store.currentQ-1]; const text = s.lyrics || ''; const from = q.phraseStart, to = q.phraseEnd; const phrase = text.slice(from, to);
  const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9’'-]+/g; const ends: number[] = []; let m: RegExpExecArray | null; while((m=re.exec(phrase))!==null){ ends.push(m.index+m[0].length); }
  const cutIdx = clamp(q.cutoffWords, 0, ends.length); const cutChar = cutIdx === 0 ? 0 : ends[cutIdx-1];
  return { first: phrase.slice(0, cutChar), rest: phrase.slice(cutChar), phrase };
}

function updateSelectionDisplay(from: number, to: number){ if (to < from) [from, to] = [to, from]; selFrom.textContent = isFinite(from) ? String(from) : '—'; selTo.textContent = isFinite(to) ? String(to) : '—'; selLen.textContent = isFinite(from)&&isFinite(to) ? String(Math.max(0, to - from)) : '0'; selWords.textContent = String(phraseWordInfo().count); }

function updatePreviews(){ const s = store.activeSet(); const q = s.questions[store.currentQ-1]; const text = s.lyrics || ''; const from = q.phraseStart, to = q.phraseEnd; if (!text || to <= from){ maskedPreview.textContent = '—'; fullPhrase.textContent = '—'; return; } const { first, rest } = splitPhraseForQ(); maskedPreview.textContent = first + (rest.length ? ' ____' : ''); fullPhrase.textContent = first + ' | ' + rest; }

export function bindLyrics(){
  lyrics.addEventListener('select', ()=>{ const from = lyrics.selectionStart ?? 0; const to = lyrics.selectionEnd ?? 0; updateSelectionDisplay(from, to); });
  lyrics.addEventListener('input', ()=>{ const s = store.activeSet(); s.lyrics = lyrics.value; store.persistLocal(); updateSelectionDisplay(s.questions[store.currentQ-1].phraseStart, s.questions[store.currentQ-1].phraseEnd); updatePreviews(); });
  useSelection.addEventListener('click', ()=>{ const s = store.activeSet(); let from = lyrics.selectionStart ?? 0; let to = lyrics.selectionEnd ?? 0; if (to < from) [from, to] = [to, from]; if (to === from) return; const q = s.questions[store.currentQ-1]; q.phraseStart = from; q.phraseEnd = to; q.cutoffWords = 0; const info = phraseWordInfo(); cutoffRange.max = String(info.count); cutoffRange.value = '0'; cutWords.textContent = '0'; updateSelectionDisplay(from, to); updatePreviews(); store.persistLocal(); });
  cutoffRange.addEventListener('input', ()=>{ const s = store.activeSet(); const q = s.questions[store.currentQ-1]; q.cutoffWords = +cutoffRange.value; cutWords.textContent = String(q.cutoffWords); updatePreviews(); });
}

export function loadLyricsToUI(){ const s = store.activeSet(); const q = s.questions[store.currentQ-1]; lyrics.value = s.lyrics || ''; updateSelectionDisplay(q.phraseStart, q.phraseEnd); const info = phraseWordInfo(); cutoffRange.max = String(info.count); cutoffRange.value = String(Math.min(q.cutoffWords, info.count)); cutWords.textContent = cutoffRange.value; updatePreviews(); }


