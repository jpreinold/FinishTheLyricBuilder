import { drawSlide } from './render';
import { player } from '../audio/player';
// Import type as any to avoid TS mismatch across versions; we create once lazily
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import * as FF from '@ffmpeg/ffmpeg';

const exportHint = document.getElementById('exportHint') as HTMLSpanElement;
const stage = document.getElementById('stage') as HTMLCanvasElement;

export async function runShow({slides, fps}: any, {record=false, filename='show'}: {record?: boolean; filename?: string} = {}){
  if (!slides || !slides.length){ alert('Build the show first.'); return; }
  exportHint.textContent='';
  let recorder: MediaRecorder | null = null; const chunks: BlobPart[] = []; let combinedStream: MediaStream | null = null;
  if (record){
    const canvasStream = (stage as any).captureStream(fps||30) as MediaStream;
    let audioStream: MediaStream | null = null;
    try {
      // Try native capture first (incl. Firefox's mozCaptureStream)
      const native = ((player as any).captureStream && (player as any).captureStream())
        || ((player as any).mozCaptureStream && (player as any).mozCaptureStream());
      if (native && native.getAudioTracks().length) audioStream = native as MediaStream;
    } catch {}
    // Fallback: capture via Web Audio without altering audible playback
    if (!audioStream){
      try {
        const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (AC){
          const ac: AudioContext = (window as any).__ftl_ac || new AC();
          (window as any).__ftl_ac = ac;
          await ac.resume().catch(()=>{});
          let src: MediaElementAudioSourceNode = (window as any).__ftl_src;
          if (!src){
            src = ac.createMediaElementSource(player);
            (window as any).__ftl_src = src;
          }
          let dest: MediaStreamAudioDestinationNode = (window as any).__ftl_dest;
          if (!dest){
            dest = ac.createMediaStreamDestination();
            (window as any).__ftl_dest = dest;
            // Connect only to the recording destination; the element keeps its own playback path
            try { src.connect(dest); } catch {}
          }
          audioStream = dest.stream;
        }
      } catch (err){
        console.warn('AudioContext capture fallback failed', err);
      }
    }
    if (audioStream && audioStream.getAudioTracks().length){ combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioStream.getAudioTracks()]); }
    else { combinedStream = canvasStream; exportHint.textContent = 'Note: audio capture not supported; exporting silent video.'; }
    const candidates = [
      'video/mp4;codecs=h264,aac',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    let mimeType: string | '' = '';
    const M = (window as any).MediaRecorder;
    if (M && typeof M.isTypeSupported === 'function'){
      mimeType = candidates.find(t => M.isTypeSupported(t)) as string || '';
    }
    try {
      recorder = mimeType ? new MediaRecorder(combinedStream!, { mimeType }) : new MediaRecorder(combinedStream!);
      // If the ctor accepted no mime type, read back what it chose
      if (!mimeType) mimeType = recorder.mimeType || '';
    } catch {
      alert('MediaRecorder not supported in this browser.');
      return;
    }
    recorder.onerror = (e: any) => { console.error('MediaRecorder error', e?.error||e); exportHint.textContent = 'Recording failed.'; };
    recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = async ()=>{
      const blob = new Blob(chunks, {type:mimeType || 'video/webm'});
      // If we already have MP4, just download. Otherwise, try in-browser transcode to MP4.
      if ((mimeType||'').includes('mp4')){
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename + '.mp4'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=> URL.revokeObjectURL(url), 30000); return;
      }
      try {
        exportHint.textContent = 'Converting to MP4… (this may take a minute)';
        const mp4Blob = await transcodeWebmToMp4(blob, (p)=>{ exportHint.textContent = `Converting to MP4… ${Math.round(p*100)}%`; });
        const url = URL.createObjectURL(mp4Blob); const a = document.createElement('a'); a.href = url; a.download = filename + '.mp4'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=> URL.revokeObjectURL(url), 30000);
        exportHint.textContent = '';
      } catch(err){
        console.error(err);
        exportHint.textContent = 'MP4 conversion failed. Downloading WebM instead.';
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename + '.webm'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=> URL.revokeObjectURL(url), 30000);
      }
    };
    recorder.start();
  }
  for (const slide of slides){
    const dur = Math.max(0, slide.duration||0);
    const startT = performance.now();
    if (slide.audio){
      try {
        const target = Math.max(0, slide.audio.start || 0);
        if (isFinite(player.duration)){
          player.currentTime = Math.min(Math.max(0, player.duration - 0.05), target);
        } else {
          player.currentTime = target;
        }
        player.muted = false;
        await player.play().catch(()=>{});
      } catch {
        // Continue silently if autoplay is blocked; visuals will still run
      }
    } else {
      if (!record) player.pause();
    }
    await new Promise<void>(res=>{ const tick=()=>{ const t = performance.now(); const prog = dur? (t-startT)/ (dur*1000) : 1; drawSlide(slide, prog); if (prog>=1){ if (slide.audio){ player.pause(); } res(); } else { requestAnimationFrame(tick); } }; tick(); });
  }
    if (record){ await new Promise(r=> setTimeout(r, 200)); try { (recorder as MediaRecorder).stop(); } catch(e){ console.error('Failed to stop recorder', e); } }
}

let __ffmpeg: any | null = null;
async function transcodeWebmToMp4(webmBlob: Blob, onProgress?: (p:number)=>void): Promise<Blob>{
  if (!__ffmpeg){
    const createFFmpeg: any = (FF as any).createFFmpeg || (FF as any).default?.createFFmpeg;
    __ffmpeg = createFFmpeg({
      log: false,
      corePath: 'https://unpkg.com/@ffmpeg/core@0.12.7/dist/ffmpeg-core.js',
      progress: ({ ratio }: any) => { if (onProgress) onProgress(ratio || 0); }
    } as any);
    await __ffmpeg.load();
  }
  const data = new Uint8Array(await webmBlob.arrayBuffer());
  const inName = 'in.webm';
  const out1 = 'out_aac.mp4';
  const out2 = 'out_mp3.mp4';
  const out3 = 'out_silent.mp4';
  __ffmpeg.FS('writeFile', inName, data);
  // Attempt 1: H.264 + AAC (best compatibility)
  try {
    await __ffmpeg.run('-i', inName, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out1);
    const buf = __ffmpeg.FS('readFile', out1);
    __ffmpeg.FS('unlink', inName); __ffmpeg.FS('unlink', out1);
    return new Blob([buf.buffer], { type: 'video/mp4' });
  } catch {}
  // Attempt 2: H.264 + MP3 (fallback if AAC unavailable in the build)
  try {
    await __ffmpeg.run('-i', inName, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'libmp3lame', '-b:a', '192k', '-movflags', '+faststart', out2);
    const buf = __ffmpeg.FS('readFile', out2);
    __ffmpeg.FS('unlink', inName); __ffmpeg.FS('unlink', out2);
    return new Blob([buf.buffer], { type: 'video/mp4' });
  } catch {}
  // Attempt 3: Video only MP4 (last resort)
  try {
    await __ffmpeg.run('-i', inName, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', out3);
    const buf = __ffmpeg.FS('readFile', out3);
    __ffmpeg.FS('unlink', inName); __ffmpeg.FS('unlink', out3);
    return new Blob([buf.buffer], { type: 'video/mp4' });
  } catch (err) {
    try { __ffmpeg.FS('unlink', inName); } catch {}
    throw err;
  }
}


