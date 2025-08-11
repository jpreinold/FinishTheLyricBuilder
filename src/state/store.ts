import { Project, SongSet, Question } from '../types';

class Store extends EventTarget {
  project: Project = { title: 'My Quiz', activeSetId: null, sets: [] };
  currentQ = 1;

  newSet(name='Set 1'): SongSet {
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

  ensureQuestions(set: SongSet){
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
      } as Question;
    }
  }

  initIfEmpty(){
    if (!this.project.sets.length){
      const s = this.newSet('Set 1');
      this.ensureQuestions(s);
      this.project.sets.push(s);
      this.project.activeSetId = s.id;
    }
  }

  activeSet(): SongSet {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return this.project.sets.find(s => s.id === this.project.activeSetId)!;
  }

  persistLocal(){ localStorage.setItem('ftl_builder_v3', JSON.stringify(this.project)); }
  loadLocal(){
    const raw = localStorage.getItem('ftl_builder_v3');
    if (!raw) return;
    try { const obj = JSON.parse(raw); if (obj && obj.sets) this.project = obj; } catch {}
  }
}

export const store = new Store();


