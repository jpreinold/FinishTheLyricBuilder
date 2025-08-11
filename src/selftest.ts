import { store } from './state/store';

export function runSelfTests(){
  console.groupCollapsed('FTL Builder self-tests');
  console.assert(!!document.getElementById('player'), 'audio#player exists');
  console.assert(!!(document.getElementById('waveCanvas') as HTMLCanvasElement).getContext('2d'), 'waveCanvas 2D context available');
  console.assert(!!(document.getElementById('stage') as HTMLCanvasElement).getContext('2d'), 'stage canvas exists for slides');
  console.groupEnd();
}


