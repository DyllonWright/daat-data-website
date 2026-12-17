import {open,sleep} from './cdp.mjs';import {writeFileSync} from 'node:fs';
const b=await open(process.argv[2]);await b.size(1920,1080);await b.go('transcripture',14000);
console.log(await b.js(`document.querySelector('#cover').className+' '+document.querySelector('.tome-gl')?.width`));
await b.js(`Object.defineProperty(window,'devicePixelRatio',{value:1.6,configurable:true});dispatchEvent(new Event('resize'))`);await sleep(1500);
const u=await b.js(`__tome.yaw(.66,.17);__tome.still()`);writeFileSync('px/poster.png',Buffer.from(u.split(',')[1],'base64'));await b.end();
