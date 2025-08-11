import { buildManifest } from './manifest';
import { drawSlide } from './render';
import { runShow } from './runner';

const buildShowBtn = document.getElementById('buildShow') as HTMLButtonElement;
const previewShowBtn = document.getElementById('previewShow') as HTMLButtonElement;
const exportShowBtn = document.getElementById('exportShow') as HTMLButtonElement;
const titleText = document.getElementById('titleText') as HTMLInputElement;
const titleDur = document.getElementById('titleDur') as HTMLInputElement;
const stage = document.getElementById('stage') as HTMLCanvasElement;

export function bindSlideControls(){
  // Ensure the canvas's internal resolution matches its displayed size to avoid stretching
  const resizeStage = () => {
    const rect = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const newW = Math.max(1, Math.floor(rect.width * dpr));
    const newH = Math.max(1, Math.floor(rect.height * dpr));
    if (stage.width !== newW || stage.height !== newH){
      stage.width = newW; stage.height = newH;
      // draw a frame so the user sees the crisp canvas immediately
      drawSlide({type:'title', text:titleText.value, duration:+titleDur.value||5}, 0);
    }
  };
  resizeStage();
  window.addEventListener('resize', resizeStage);

  buildShowBtn.addEventListener('click', ()=>{ const manifest = buildManifest(); if (!manifest) return; console.groupCollapsed('Show manifest'); console.log(manifest); console.groupEnd(); drawSlide({type:'title', text:titleText.value, duration:+titleDur.value||5}, 0); });
  previewShowBtn.addEventListener('click', async ()=>{ const manifest = buildManifest(); if (!manifest) return; await runShow(manifest, {record:false}); });
  exportShowBtn.addEventListener('click', async ()=>{ const manifest = buildManifest(); if (!manifest) return; await runShow(manifest, {record:true, filename:'finish-the-lyric'}); });
}


