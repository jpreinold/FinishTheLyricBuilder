export type Question = {
  id: number;
  audioStart: number;
  audioEnd: number;
  stopAt: number;
  phraseStart: number;
  phraseEnd: number;
  cutoffWords: number;
};

export type Viewport = { start: number; end: number };

export type AudioMeta = {
  name: string | null;
  duration: number;
  peaks: Float32Array | null;
  sr: number;
};

export type SongSet = {
  id: string;
  name: string;
  audio: AudioMeta;
  lyrics: string;
  numQuestions: number;
  viewport: Viewport;
  questions: Question[];
};

export type Project = {
  title: string;
  activeSetId: string | null;
  sets: SongSet[];
};

export type Manifest = {
  width: number;
  height: number;
  fps: number;
  slides: any[];
} | null;


