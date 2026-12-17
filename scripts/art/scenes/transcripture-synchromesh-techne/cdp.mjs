import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function open(out) {
  mkdirSync(out, { recursive: true });
  const P = 9413;
  const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + P, '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'daat-c-')), '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let list; for (let i = 0; i < 60 && !list; i++) { await sleep(250); try { list = await (await fetch(`http://127.0.0.1:${P}/json`)).json(); } catch {} }
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(); const errs = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d.result ?? d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description); else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push(d.params.entry.text + ' ' + d.params.entry.url); };
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  const b = {
    errs, send, sleep,
    size: async (w, h) => { await send('Emulation.setTouchEmulationEnabled', { enabled: w < 768, maxTouchPoints: 5 }); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 768 }); },
    go: async (p, ms = 2600) => { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: 'http://localhost:8010/' + p }); await sleep(ms); },
    js: async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }); return r.exceptionDetails ? 'EXC ' + r.exceptionDetails.exception?.description : r.result?.value; },
    to: async (sel, off = 0) => { await b.js(`document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().top+scrollY-${off})`); await sleep(700); },
    shot: async n => { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); writeFileSync(join(out, n + '.jpg'), Buffer.from(s.data, 'base64')); },
    click: async sel => { const r = await b.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await sleep(300); return r; },
    move: async (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
    key: async (key, code = key, text) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text, windowsVirtualKeyCode: { Enter: 13, Tab: 9, Escape: 27, ArrowRight: 39, ArrowLeft: 37 }[key] }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code }); await sleep(150); },
    type: async t => { await send('Input.insertText', { text: t }); await sleep(400); },
    end: async () => { await send('Browser.close').catch(() => {}); ch.kill(); console.log('errors:', errs.length ? errs.join('\n').slice(0, 800) : 'none'); process.exit(0); }
  };
  return b;
}
