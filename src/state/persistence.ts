import { store } from './store';

export const persistLocal = () => store.persistLocal();
export const loadLocal = () => store.loadLocal();

export function bindJsonButtons(){
  const saveJSON = document.getElementById('save') as HTMLButtonElement;
  const loadJSON = document.getElementById('load') as HTMLButtonElement;
  const loadFile = document.getElementById('loadFile') as HTMLInputElement;

  saveJSON.addEventListener('click', ()=>{
    const blob = new Blob([JSON.stringify(store.project, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = (store.project.title || 'quiz') + '.ftl.v3.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=> URL.revokeObjectURL(url), 2000);
  });

  loadJSON.addEventListener('click', ()=> loadFile.click());
  loadFile.addEventListener('change', (e)=>{
    const input = e.target as HTMLInputElement; const f = input.files?.[0]; if (!f) return; const reader = new FileReader();
    reader.onload = () => { try { const obj = JSON.parse(String(reader.result)); if (obj && obj.sets){ store.project = obj; store.initIfEmpty(); for (const s of store.project.sets) store.ensureQuestions(s); } else { alert('Invalid JSON: missing sets'); } } catch { alert('Invalid JSON'); } };
    reader.readAsText(f);
  });
}

export function bindClearAll(){
  const clearAll = document.getElementById('clearAll') as HTMLButtonElement;
  const player = document.getElementById('player') as HTMLAudioElement;
  const audioName = document.getElementById('audioName') as HTMLSpanElement;
  const audioDur = document.getElementById('audioDur') as HTMLSpanElement;
  clearAll.addEventListener('click', ()=>{
    if (!confirm('Clear current project?')) return;
    localStorage.removeItem('ftl_builder_v3');
    store.project = { title:'My Quiz', activeSetId:null, sets:[] };
    store.initIfEmpty();
    player.src = '';
    audioName.textContent = 'No audio';
    audioDur.textContent = '--:--';
  });
}


