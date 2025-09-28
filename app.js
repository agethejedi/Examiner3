import { renderThumbnail } from './thumbnail.js';
import { highlightEdges } from './edges.js';
import { scoreChecks, scoreEmail, scoreWallets } from './scoring.js';
import { CONFIG } from './config.js';

// Tabs
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

// Clear
document.querySelectorAll('[data-clear]').forEach(btn => {
  btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-clear');
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
});

// Score ring
const ringEl = document.getElementById('scoreRing');
const ringCtx = ringEl.getContext('2d');
const scoreValueEl = document.getElementById('scoreValue');
function drawScoreRing(score = 40){
  const w = ringEl.width, h = ringEl.height;
  ringCtx.clearRect(0,0,w,h);
  const cx = w/2, cy = h/2, r = Math.min(w,h)/2 - 16;
  const color = score < 50 ? '#16a34a' : (score < 75 ? '#f6c453' : '#ef6464');
  ringCtx.strokeStyle = 'rgba(255,255,255,0.08)'; ringCtx.lineWidth = 16;
  ringCtx.beginPath(); ringCtx.arc(cx, cy, r, 0, Math.PI*2); ringCtx.stroke();
  const end = (score/100)*Math.PI*2 - Math.PI/2;
  ringCtx.strokeStyle = color; ringCtx.lineCap='round';
  ringCtx.beginPath(); ringCtx.arc(cx, cy, r, -Math.PI/2, end, false); ringCtx.stroke();
  scoreValueEl.textContent = String(score);
}
drawScoreRing(40);

// Risk Analysis pie (smaller than donut)
const pieEl = document.getElementById('riskPie');
let pie = new Chart(pieEl, {
  type: 'pie',
  data: { labels: [], datasets: [{ data: [], borderWidth:0,
    backgroundColor:['rgba(0,229,255,0.35)','rgba(0,229,255,0.28)','rgba(0,229,255,0.42)','rgba(0,229,255,0.30)','rgba(0,229,255,0.24)','rgba(0,229,255,0.38)','rgba(0,229,255,0.20)'] }]},
  options: { plugins:{ legend:{ display:false }, tooltip:{ enabled:true }}},
});

// Flags list (vertical with descriptions)
const riskFlagsEl = document.getElementById('riskFlags');
function setFlags(items){
  riskFlagsEl.innerHTML = '';
  items.forEach(i => {
    const row = document.createElement('div');
    row.className = 'flag';
    row.innerHTML = `<span class="badge ${i.level}">${i.level[0].toUpperCase()+i.level.slice(1)}</span><div>${i.text}</div>`;
    riskFlagsEl.appendChild(row);
  });
}
setFlags([]);

// ---- Checks: OCR + Edges + ABA ----
const upload = document.getElementById('checkUpload');
const mainCanvas = document.getElementById('mainCanvas');
const toggleEdges = document.getElementById('toggleEdges');
const edgeThreshold = document.getElementById('edgeThreshold');
const edgeAlpha = document.getElementById('edgeAlpha');
const ocrOutput = document.getElementById('ocrOutput');

let lastBitmap = null;
let lastEdgeDensity = 0;

upload.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  await drawToMain(file);
  await renderThumbnail(file);
  if (toggleEdges.checked) applyEdges();
});

document.getElementById('runOCR').addEventListener('click', async () => {
  if (!lastBitmap) return;
  const blob = await bitmapToBlob(lastBitmap);
  ocrOutput.textContent = 'Running OCR...';
  const { data } = await Tesseract.recognize(blob, 'eng', { logger: m => {} });
  ocrOutput.textContent = data?.text?.trim() || '(no text found)';
});

toggleEdges.addEventListener('change', () => { redraw().then(() => { if (toggleEdges.checked) applyEdges(); }); });
edgeThreshold.addEventListener('input', () => { if (toggleEdges.checked) { redraw().then(applyEdges); } });
edgeAlpha.addEventListener('input', () => { if (toggleEdges.checked) { redraw().then(applyEdges); } });

async function drawToMain(fileOrBitmap){
  const bmp = fileOrBitmap instanceof ImageBitmap ? fileOrBitmap : await createImageBitmap(fileOrBitmap);
  lastBitmap = bmp;
  mainCanvas.width = bmp.width;
  mainCanvas.height = bmp.height;
  const ctx = mainCanvas.getContext('2d');
  ctx.clearRect(0,0,mainCanvas.width, mainCanvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(bmp, 0, 0);
}
async function redraw(){ if (lastBitmap) await drawToMain(lastBitmap); }
function applyEdges(){
  const threshold = Number(edgeThreshold.value || 70);
  const alpha = Number(edgeAlpha.value || 35) / 100;
  lastEdgeDensity = highlightEdges(mainCanvas, { threshold, alpha }) || 0;
}
async function bitmapToBlob(bitmap){
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width; canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap,0,0);
  const blob = await new Promise(res=> canvas.toBlob(res, 'image/png', 0.95));
  return blob;
}

// ABA helpers
function getRouting(){ return (document.getElementById('abaInput').value || '').replace(/\D/g,'').slice(0,9); }
function abaChecksum(rn){ const w=[3,7,1,3,7,1,3,7,1]; let s=0; for(let i=0;i<9;i++) s+= Number(rn[i])*w[i]; return s%10===0; }

document.getElementById('validateABA').addEventListener('click', () => {
  const rn = getRouting();
  const status = document.getElementById('abaStatus');
  if (!rn) { status.textContent = 'Enter a 9-digit routing number.'; return; }
  status.textContent = abaChecksum(rn) ? 'Checksum valid.' : 'Invalid routing number (checksum failed).';
});
document.getElementById('lookupABA').addEventListener('click', async () => {
  const rn = getRouting();
  const status = document.getElementById('abaStatus');
  if (!rn) { status.textContent = 'Enter a 9-digit routing number.'; return; }
  if (!CONFIG.ABA_API_URL) { status.textContent = 'Configure ABA_API_URL in config.js to enable lookup.'; return; }
  status.textContent = 'Looking up...';
  try{
    const res = await fetch(CONFIG.ABA_API_URL + encodeURIComponent(rn));
    const data = await res.json();
    status.textContent = data?.bank ? `Bank: ${data.bank} — ${data.city}, ${data.state}` : JSON.stringify(data);
  }catch(e){
    status.textContent = 'ABA lookup failed (CORS or API error).';
  }
});

// ---- Email helper: domain + gov/mil checks ----
document.getElementById('scanEmailLinks').addEventListener('click', async () => {
  const text = document.getElementById('emailInput').value || '';
  const out = document.getElementById('emailChecks');
  const urls = (text.match(/https?:\/\/[^\s)]+/gi) || []).slice(0,50);
  if (urls.length===0){ out.textContent = 'No links detected.'; return; }
  const lines = [];
  for (const u of urls){
    try{
      const host = new URL(u).hostname.toLowerCase();
      const isGov = /\.gov$|\.mil$/.test(host);
      lines.push(`• ${u}  — host: ${host}  — gov/mil: ${isGov ? 'YES' : 'no'}`);
    }catch(e){
      lines.push(`• ${u} — invalid URL`);
    }
  }
  out.textContent = lines.join('\n');
});

// ---- Start buttons -> update outputs ----
document.getElementById('startCheck').addEventListener('click', () => {
  const rn = getRouting();
  const abaOk = rn ? abaChecksum(rn) : true;
  const ocrText = document.getElementById('ocrOutput').textContent || '';
  const { score, components, flags } = scoreChecks({ abaChecksumOk: abaOk, edgeDensity: lastEdgeDensity, ocrText });
  updateOutputs(score, components, flags);
});

document.getElementById('startEmail').addEventListener('click', () => {
  const text = document.getElementById('emailInput').value || '';
  const { score, components, flags } = scoreEmail({ text });
  updateOutputs(score, components, flags);
});

document.getElementById('startWallet').addEventListener('click', () => {
  const raw = (document.getElementById('walletInput').value || '');
  const addresses = raw.split(/[\s,]+/).map(s=>s.trim()).filter(Boolean);
  const networks = Array.from(document.querySelectorAll('.net:checked')).map(n=>n.value);
  const { score, components, flags } = scoreWallets({ addresses, networks });
  updateOutputs(score, components, flags);
});

function updateOutputs(score, components, flags){
  drawScoreRing(score);
  pie.data.labels = components.map(c=>c.label);
  pie.data.datasets[0].data = components.map(c=>c.value);
  pie.update();
  setFlags(flags);
}
