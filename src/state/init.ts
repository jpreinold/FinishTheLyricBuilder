import { store } from './store';

export function bootProject(){
  store.loadLocal();
  store.initIfEmpty();
  for (const s of store.project.sets) store.ensureQuestions(s);
}


