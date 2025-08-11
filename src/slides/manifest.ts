import { store } from '../state/store';
import { clamp } from '../utils/number';

export function splitPhraseForQ(){
  const s = store.activeSet(); const q = s.questions[store.currentQ-1]; const text = s.lyrics || ''; const from = q.phraseStart, to = q.phraseEnd; const phrase = text.slice(from, to);
  const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9’'-]+/g; const ends: number[] = []; let m: RegExpExecArray | null; while((m=re.exec(phrase))!==null){ ends.push(m.index+m[0].length); }
  const cutIdx = clamp(q.cutoffWords, 0, ends.length); const cutChar = cutIdx === 0 ? 0 : ends[cutIdx-1];
  return { first: phrase.slice(0, cutChar), rest: phrase.slice(cutChar) };
}

export function buildManifest(){
  const s = store.activeSet(); if (!s) return null; const slides: any[] = []; const stage = document.getElementById('stage') as HTMLCanvasElement; const W = stage.width, H = stage.height, FPS = 30;
  const titleText = (document.getElementById('titleText') as HTMLInputElement).value;
  const titleDur = +(document.getElementById('titleDur') as HTMLInputElement).value || 5;
  const promptText = (document.getElementById('promptText') as HTMLInputElement).value;
  const qIntroDur = +(document.getElementById('qIntroDur') as HTMLInputElement).value || 5;
  const outroText = (document.getElementById('outroText') as HTMLInputElement).value;
  const outroDur = +(document.getElementById('outroDur') as HTMLInputElement).value || 5;
  slides.push({type:'title', duration:titleDur, text:titleText});
  for (let i=0;i<s.numQuestions;i++){
    const q = s.questions[i]; const dur1 = Math.max(0, (q.stopAt||q.audioEnd) - q.audioStart); const dur2 = Math.max(0, q.audioEnd - (q.stopAt||q.audioEnd)); const {first, rest} = (()=>{ const text = s.lyrics || ''; const phrase = text.slice(q.phraseStart, q.phraseEnd); const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9’'-]+/g; const ends: number[] = []; let m: RegExpExecArray | null; while((m=re.exec(phrase))!==null){ ends.push(m.index+m[0].length); } const cutIdx = clamp(q.cutoffWords, 0, ends.length); const cutChar = cutIdx === 0 ? 0 : ends[cutIdx-1]; return { first: phrase.slice(0, cutChar), rest: phrase.slice(cutChar) }; })();
    slides.push({type:'q-intro', duration:qIntroDur, qnum:i+1});
    slides.push({type:'q-part1', duration:dur1, qnum:i+1, text:first, audio:{start:q.audioStart, end:q.stopAt||q.audioEnd}});
    slides.push({type:'q-gap', duration:dur2, qnum:i+1, text:promptText});
    slides.push({type:'q-part2', duration:dur2, qnum:i+1, text:rest, audio:{start:q.stopAt||q.audioEnd, end:q.audioEnd}});
  }
  slides.push({type:'outro', duration:outroDur, text:outroText});
  return {width:W, height:H, fps:FPS, slides};
}


