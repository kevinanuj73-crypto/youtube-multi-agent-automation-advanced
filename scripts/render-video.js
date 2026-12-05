import fs from 'node:fs';
import { renderVideo } from '../src/media/ffmpeg.js';
const file=process.argv[2];
if(!file){console.error('Usage: npm run render -- examples/shorts-job.json');process.exit(1);}
const job=JSON.parse(fs.readFileSync(file,'utf8'));
console.log(JSON.stringify(await renderVideo(job),null,2));
