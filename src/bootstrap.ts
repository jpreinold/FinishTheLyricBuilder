import './styles.css';
import { bootProject } from './state/init';
import { store } from './state/store';
import { bindSetControls, buildQBar, buildSetSelect, loadQuestionToUI } from './ui/sets';
import { bindKeyboard } from './ui/keyboard';
import { bindLyrics } from './lyrics/editor';
import { bindWaveformInteractions, resizeCanvas } from './audio/waveform';
import { bindPlayerAnimation } from './audio/player';
import { bindSlideControls } from './slides/controls';
import { bindAudioInput } from './ui/audioInput';
import { bindJsonButtons, bindClearAll } from './state/persistence';
import { runSelfTests } from './selftest';

(() => {
  bootProject();
  buildSetSelect();
  const s0 = store.activeSet();
  (document.getElementById('numQuestions') as HTMLInputElement).value = String(s0 ? s0.numQuestions : 5);
  buildQBar();
  loadQuestionToUI();
  resizeCanvas();
  bindWaveformInteractions();
  bindPlayerAnimation();
  bindSetControls();
  bindLyrics();
  bindKeyboard();
  bindSlideControls();
  bindAudioInput();
  bindJsonButtons();
  bindClearAll();
  runSelfTests();
})();


