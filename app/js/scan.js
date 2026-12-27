// Reads barcodes from the camera or from a photo. The reader is part of the app and works without a network.
import { checkDigitOk } from './nutri.js';
let ready;
function reader() {
  return ready ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'lib/zxing.js';
    s.onload = () => { ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => new URL('lib/' + f, document.baseURI).href } }); ok(ZXingWASM); };
    s.onerror = () => { ready = null; no(new Error('The scanner did not load.')); }; document.head.append(s);
  });
}
const OPTIONS = { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, tryRotate: true, maxNumberOfSymbols: 1 };
async function read(image) { const z = await reader(), r = (await z.readBarcodes(image, OPTIONS)).find(r => r.isValid !== false && r.text); return r ? { code: r.text, format: String(r.format) } : null; }
export async function fromPhoto(file) {
  const img = await createImageBitmap(file), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  for (const side of [1400, 2400, 800]) { const k = Math.min(1, side / Math.max(img.width, img.height)); c.width = img.width * k; c.height = img.height * k; g.drawImage(img, 0, 0, c.width, c.height); const r = await read(g.getImageData(0, 0, c.width, c.height)); if (r) return r; }
  return null;
}
/** Runs the camera in a video element until a code was seen twice. Returns { stop, torch }. */
export async function live(video, found) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  let on = true, last = '', timer; const track = stream.getVideoTracks()[0], stop = () => { on = false; clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  try { video.srcObject = stream; await video.play(); await reader(); } catch (e) { stop(); throw e; }
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const look = async () => {
    if (!on) return;
    try {
      if (video.videoWidth) {
        const w = video.videoWidth, h = video.videoHeight, sw = w * 0.92, sh = Math.min(h * 0.6, sw * 0.75), k = Math.min(1, 1100 / sw); c.width = sw * k; c.height = sh * k;
        g.drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
        const r = await read(g.getImageData(0, 0, c.width, c.height));
        if (on && r) { if (r.code === last && (checkDigitOk(r.code) || /e/i.test(r.format.slice(3)))) { stop(); found(r); return; } last = r.code; }
      }
    } catch { /* one bad picture; the next one follows */ }
    timer = setTimeout(look, 90);
  };
  look();
  return { stop, torch: track.getCapabilities?.().torch ? v => track.applyConstraints({ advanced: [{ torch: v }] }) : null };
}
