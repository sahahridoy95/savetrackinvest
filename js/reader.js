// Reads text out of a file or photo on this device: CSV/text, text PDFs (pdf.js) or pictures/scanned PDFs (Tesseract OCR). Nothing is uploaded.
import { L } from './i18n.js';
const loadScript = src => new Promise((res, rej) => { if ([...document.scripts].some(s => s.src === new URL(src, location.href).href)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); });
const abs = p => new URL(p, location.href).href;
let status = () => {};

async function ocr(images) {
  await loadScript('vendor/ocr/tesseract.min.js');
  const logger = m => { if (m.status === 'recognizing text') status(L('ছবি পড়া হচ্ছে… ', 'Reading the picture… ') + Math.round(m.progress * 100) + '%'); };
  let w, err;
  try { w = await window.Tesseract.createWorker('eng', 1, { workerPath: abs('vendor/ocr/worker.min.js'), corePath: abs('vendor/ocr/'), langPath: abs('vendor/ocr/lang'), gzip: true, workerBlobURL: false, logger }); }
  catch (e1) {
    err = e1;
    try { w = await window.Tesseract.createWorker('eng', 1, { logger }); }          // online fallback: the library's own free CDN files
    catch (e2) { throw new Error('OCR: ' + (e1?.message || e1) + ' / ' + (e2?.message || e2)); }
  }
  try { await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); let out = ''; for (const im of images) { const r = await w.recognize(im); out += r.data.text + '\n'; } return out; }
  finally { await w.terminate(); }
}
async function pdfText(file) {
  await loadScript('vendor/pdf/pdf.min.js');
  const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = abs('vendor/pdf/pdf.worker.min.js');
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise; let text = '';
  for (let i = 1; i <= Math.min(pdf.numPages, 12); i++) {
    const pg = await pdf.getPage(i), tc = await pg.getTextContent(), lines = new Map();
    for (const it of tc.items) { const y = Math.round(it.transform[5] / 3); (lines.get(y) || lines.set(y, []).get(y)).push(it); }
    for (const y of [...lines.keys()].sort((a, b) => b - a)) text += lines.get(y).sort((a, b) => a.transform[4] - b.transform[4]).map(t => t.str).join('  ') + '\n';
  }
  if (text.replace(/\s/g, '').length > 40) return text;
  status(L('স্ক্যান করা PDF — ছবির মতো পড়া হচ্ছে…', 'Scanned PDF — reading like a photo…')); const imgs = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 4); i++) { const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; imgs.push(c); }
  return ocr(imgs);
}
export async function readFile(f, onStatus) {
  status = onStatus || (() => {});
  const n = (f.name || '').toLowerCase();
  if (f.type.startsWith('image/')) return ocr([f]);
  if (n.endsWith('.pdf') || f.type === 'application/pdf') return pdfText(f);
  return f.text();
}

