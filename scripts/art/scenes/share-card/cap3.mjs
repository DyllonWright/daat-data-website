import { open } from './cdp3.mjs';
import { writeFileSync } from 'node:fs';
const [,,out,w,h,...qs]=process.argv; const b=await open(out);
await b.size(+w,+h);
for(const q of qs){const [n,s]=q.split(':');await b.go('?'+s+'#x',4500);const r=await b.send('Page.captureScreenshot',{format:'png'});writeFileSync(out+'/'+n+'.png',Buffer.from(r.data,'base64'));}
await b.end();
