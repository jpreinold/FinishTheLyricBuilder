import { clamp } from '../utils/number';

const stage = document.getElementById('stage') as HTMLCanvasElement;
const stageCtx = stage.getContext('2d')!;

function wrapLines(text: string, maxWidth: number, font: string): string[]{
  if (!text) return [''];
  stageCtx.font = font;
  const words = text.split(/\s+/g);
  const lines: string[] = [];
  let current = '';
  for (const word of words){
    const test = current ? current + ' ' + word : word;
    const width = stageCtx.measureText(test).width;
    if (width > maxWidth && current){
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawWrappedCentered(text: string, centerY: number, baseFontPx: number, weight='bold'){
  const w = stage.width, h = stage.height;
  const margin = Math.floor(w * 0.1);
  const maxWidth = w - margin*2;
  let fontSize = baseFontPx;
  let lines: string[] = [];
  // Reduce font size until it fits within a reasonable number of lines
  for (let attempt=0; attempt<5; attempt++){
    const font = `${weight} ${fontSize}px system-ui`;
    lines = wrapLines(text, maxWidth, font);
    const totalHeight = lines.length * fontSize * 1.2;
    if (totalHeight <= h * 0.6 && lines.every(l => stageCtx.measureText(l).width <= maxWidth)){
      break;
    }
    fontSize = Math.max(16, Math.floor(fontSize * 0.9));
  }
  stageCtx.textAlign = 'center';
  stageCtx.textBaseline = 'middle';
  stageCtx.font = `${weight} ${fontSize}px system-ui`;
  const lineHeight = fontSize * 1.2;
  const startY = centerY - (lines.length-1) * lineHeight / 2;
  for (let i=0;i<lines.length;i++){
    stageCtx.fillText(lines[i], w/2, startY + i*lineHeight);
  }
}

export function drawSlide(slide: any, progress=0){
  const w = stage.width, h = stage.height;
  // background + top bar
  stageCtx.fillStyle = '#0e1122';
  stageCtx.fillRect(0,0,w,h);
  stageCtx.fillStyle = '#2d72ff';
  stageCtx.fillRect(0,0,w,8);
  stageCtx.fillStyle = '#e9ecf1';

  if (slide.type==='title') { drawWrappedCentered(slide.text, h/2, 64, 'bold'); }
  else if (slide.type==='outro') { drawWrappedCentered(slide.text, h/2, 64, 'bold'); }
  else if (slide.type==='q-intro') { drawWrappedCentered(`Question ${slide.qnum}`, h/2, 40, 'bold'); }
  else if (slide.type==='q-part1') { drawWrappedCentered(slide.text || '', h/2, 32, 'normal'); }
  else if (slide.type==='q-gap') { drawWrappedCentered(slide.text || 'Finish the lyric!', h/2, 32, 'normal'); }
  else if (slide.type==='q-part2') { drawWrappedCentered(slide.text || '', h/2, 32, 'normal'); }

  // progress bar
  stageCtx.fillStyle = '#3a3f64';
  stageCtx.fillRect(w*0.1, h*0.9, w*0.8, 12);
  stageCtx.fillStyle = '#6aa3ff';
  stageCtx.fillRect(w*0.1, h*0.9, w*0.8*clamp(progress,0,1), 12);
}


