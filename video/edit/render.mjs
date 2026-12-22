// Renders picture plates (3840x2160), caption overlays (1920x1080, transparent) and masks with headless Chrome.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const shots = JSON.parse(fs.readFileSync('shots.json'));
const caps = JSON.parse(fs.readFileSync('caps.json'));
const STILLS = new URL('../stills/', import.meta.url).pathname;
const BRAND = new URL('../../brand/', import.meta.url).pathname;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.goto('file://' + new URL('blank.html', import.meta.url).pathname);
const BG = `background: radial-gradient(120% 120% at 50% 0%, #1d2f55 0%, #14213D 45%, #0c1428 100%);`;
const base = `*{margin:0;box-sizing:border-box} body{width:1920px;height:1080px;overflow:hidden;font-family:-apple-system,'SF Pro Display',system-ui,sans-serif}`;
async function shot(html, out, dsf, transparent = false) {
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: dsf });
  await page.setContent(`<html><head><style>${base}</style></head><body>${html}</body></html>`, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  await page.screenshot({ path: out, omitBackground: transparent });
}
const meta = {};
for (const s of shots) {
  if (s.kind !== 'img' || meta[s.image + s.layout]) continue;
  const src = 'file://' + STILLS + s.image;
  const dims = await page.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, src);
  const [nw, nh] = dims;
  let w, h, pad = 0;
  if (s.layout === 'screen') { const k = Math.min(1760 / nw, 1000 / nh); w = nw * k; h = nh * k; }
  else { pad = 36; const k = Math.min((1640 - 2 * pad) / nw, (940 - 2 * pad) / nh); w = nw * k; h = nh * k; }
  const L = (1920 - w - 2 * pad) / 2, T = (1080 - h - 2 * pad) / 2;
  const box = s.layout === 'screen'
    ? `<div style="position:absolute;left:${L}px;top:${T}px;width:${w}px;height:${h}px;border-radius:14px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.08)"><img src="${src}" style="width:100%;height:100%;display:block"></div>`
    : `<div style="position:absolute;left:${L}px;top:${T}px;padding:${pad}px;background:#fff;border-radius:24px;box-shadow:0 30px 80px rgba(0,0,0,.45)"><img src="${src}" style="width:${w}px;height:${h}px;display:block"></div>`;
  const name = s.image.replace(/\.\w+$/, '') + '-' + s.layout + '.png';
  await shot(`<div style="position:absolute;inset:0;${BG}"></div>${box}`, 'plates/' + name, 2);
  meta[s.image + s.layout] = { plate: name, nw, nh, x: L + pad, y: T + pad, w, h };
}
fs.writeFileSync('plates/meta.json', JSON.stringify(meta, null, 1));
// end card
const mark = 'file://' + BRAND + 'aurexis-mark-dark.svg';
await shot(`<div style="position:absolute;inset:0;${BG};display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center">
 <img src="${mark}" style="height:150px;margin-bottom:36px">
 <div style="font-size:104px;font-weight:700;letter-spacing:-2px">Aurexis</div>
 <div style="font-size:40px;font-weight:500;margin-top:20px;max-width:1300px;line-height:1.3;color:#dfe5f2">See everything a requirement change touches before anyone approves it.</div>
 <div style="margin-top:56px;font-size:34px;font-weight:600;color:#E4572E">github.com/jadonamite/aurexis</div>
 <div style="margin-top:14px;font-size:26px;color:#9fb0d0">Built on Atlassian Forge for Codegeist 2026</div></div>`, 'plates/endcard.png', 2);
// title (lower-left over the face)
await shot(`<div style="position:absolute;left:64px;bottom:200px;display:flex;align-items:center;gap:22px;background:rgba(13,22,41,.86);padding:22px 34px 22px 24px;border-radius:20px;color:#fff">
 <img src="${mark}" style="height:76px"><div><div style="font-size:48px;font-weight:700;letter-spacing:-.5px">Aurexis</div>
 <div style="font-size:24px;color:#c9d3e8;margin-top:4px">Change impact for medical device teams in Jira</div></div></div>`, 'caps/title.png', 1, true);
// captions
fs.mkdirSync('caps', { recursive: true });
let i = 0;
for (const c of caps) {
  const t = c[2].replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await shot(`<div style="position:absolute;left:0;right:0;bottom:64px;display:flex;justify-content:center">
  <div style="max-width:1120px;text-align:center;font-size:36px;line-height:1.32;font-weight:600;color:#fff;background:rgba(13,22,41,.86);padding:14px 30px;border-radius:16px">${t}</div></div>`, `caps/c${String(i).padStart(3, '0')}.png`, 1, true);
  i++;
}
await shot('', 'caps/blank.png', 1, true);
// face circle mask and ring (340px)
await page.setViewport({ width: 340, height: 340, deviceScaleFactor: 1 });
await page.setContent(`<body style="margin:0;background:#000"><div style="width:340px;height:340px;border-radius:50%;background:#fff"></div></body>`);
await page.screenshot({ path: 'caps/mask.png' });
await page.setViewport({ width: 360, height: 360, deviceScaleFactor: 1 });
await page.setContent(`<body style="margin:0;background:transparent"><div style="margin:10px;width:340px;height:340px;border-radius:50%;box-shadow:0 0 0 5px #fff,0 18px 40px rgba(0,0,0,.45)"></div></body>`);
await page.screenshot({ path: 'caps/ring.png', omitBackground: true });
await browser.close();
console.log('plates', Object.keys(meta).length, 'caps', i);
