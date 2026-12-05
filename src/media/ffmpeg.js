import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config } from '../config.js';

function run(bin,args) {
  return new Promise((resolve,reject)=>{
    const p=spawn(bin,args,{stdio:['ignore','ignore','pipe']}); let err='';
    p.stderr.on('data',d=>err+=d); p.on('error',reject);
    p.on('close',code=>code===0?resolve():reject(new Error(`${bin} failed: ${err.slice(-3500)}`)));
  });
}
const esc = s => path.resolve(s).replace(/\\/g,'\\\\').replace(/:/g,'\\:').replace(/'/g,"\\'").replace(/,/g,'\\,');
export async function renderVideo(job) {
  if (!Array.isArray(job.scenes)||!job.scenes.length) throw new Error('scenes array required');
  const width=job.width||1080, height=job.height||1920, fps=job.fps||30;
  if (width%2||height%2) throw new Error('width and height must be even numbers');
  const out=path.resolve(job.output||'output/final-short.mp4'); fs.mkdirSync(path.dirname(out),{recursive:true});
  const args=['-y']; const filters=[]; const labels=[];
  job.scenes.forEach((s,i)=>{
    if (!['image','video'].includes(s.type)||!s.src||!fs.existsSync(s.src)) throw new Error(`Invalid/missing media in scene ${i+1}`);
    const d=Number(s.duration); if (!(d>0&&d<=180)) throw new Error(`Scene ${i+1} duration must be 0-180 seconds`);
    if(s.type==='image') args.push('-loop','1','-t',String(d),'-i',s.src); else args.push('-i',s.src);
    const label=`v${i}`; const base=`scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,fps=${fps},format=yuv420p`;
    if(s.type==='image'&&s.motion!==false){
      const frames=Math.ceil(d*fps);
      filters.push(`[${i}:v]${base},zoompan=z='min(zoom+0.0012,1.10)':d=${frames}:s=${width}x${height}:fps=${fps},trim=duration=${d},setpts=PTS-STARTPTS[${label}]`);
    } else filters.push(`[${i}:v]${base},trim=duration=${d},setpts=PTS-STARTPTS[${label}]`);
    labels.push(`[${label}]`);
  });
  filters.push(`${labels.join('')}concat=n=${labels.length}:v=1:a=0[v0]`);
  let v='v0';
  if(job.subtitles){if(!fs.existsSync(job.subtitles)) throw new Error('Subtitle file not found');filters.push(`[${v}]subtitles='${esc(job.subtitles)}'[v1]`);v='v1';}
  const audio=[];
  if(job.voiceover){if(!fs.existsSync(job.voiceover)) throw new Error('Voiceover not found');args.push('-i',job.voiceover);audio.push(`[${job.scenes.length}:a]`);}
  if(job.music){if(!fs.existsSync(job.music)) throw new Error('Music not found');args.push('-stream_loop','-1','-i',job.music);audio.push(`[${job.scenes.length+(job.voiceover?1:0)}:a]`);}
  const duration=job.scenes.reduce((a,s)=>a+Number(s.duration),0);
  let amap=null;
  if(audio.length===1){filters.push(`${audio[0]}aresample=44100,apad,atrim=duration=${duration}[aout]`);amap='[aout]';}
  if(audio.length===2){filters.push(`${audio.join('')}amix=inputs=2:duration=longest:dropout_transition=2,aresample=44100,apad,atrim=duration=${duration}[aout]`);amap='[aout]';}
  args.push('-filter_complex',filters.join(';'),'-map',`[${v}]`);
  if(amap) args.push('-map',amap); else args.push('-an');
  args.push('-t',String(duration),'-c:v','libx264','-preset',job.preset||'fast','-crf',String(job.crf??20),'-pix_fmt','yuv420p','-r',String(fps),'-movflags','+faststart');
  if(amap) args.push('-c:a','aac','-b:a','192k');
  args.push(out);
  await run(config.ffmpegPath,args);
  return {output:out,duration,width,height,fps,format:'mp4'};
}
