export type PhotoSize = { id: string; name: string; width: number; height: number };
export const PHOTO_SIZES: PhotoSize[] = [
  { id: 'one', name: '一寸', width: 25, height: 35 },
  { id: 'two', name: '二寸', width: 35, height: 49 },
];
export type Crop = { zoom: number; x: number; y: number; rotate: number; flip: boolean };
export const DEFAULT_CROP: Crop = { zoom: 1, x: 0, y: 0, rotate: 0, flip: false };
export type Beauty = { smooth: number; brightness: number; warmth: number; contrast: number };
export const DEFAULT_BEAUTY: Beauty = { smooth: 0, brightness: 0, warmth: 0, contrast: 0 };
export type Layout = { columns: number; rows: number; count: number; rotated: boolean; tileW: number; tileH: number; startX: number; startY: number; gap: number };
export type Background = { id: string; name: string; color: string; bottom?: string };
export const BACKGROUNDS: Background[] = [
  { id: 'original', name: '原背景', color: '' },
  { id: 'white', name: '白色', color: '#ffffff' },
  { id: 'blue', name: '蓝色', color: '#438eda' },
  { id: 'red', name: '红色', color: '#d94b50' },
  { id: 'lightblue', name: '浅蓝', color: '#a7d6f4' },
  { id: 'gray', name: '浅灰', color: '#e5e7eb' },
  { id: 'gradient', name: '渐变蓝', color: '#74b9ed', bottom: '#e3f2fc' },
];
export const mmToPx = (mm: number, dpi: number) => Math.round(mm * dpi / 25.4);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function computeLayout(pw: number, ph: number, size: PhotoSize, margin: number, gap: number): Layout {
  if (![pw, ph, size.width, size.height, margin, gap].every(Number.isFinite) || pw <= 0 || ph <= 0 || size.width <= 0 || size.height <= 0 || margin < 0 || gap < 0) throw new Error('无效的排版尺寸');
  const candidates = [false, true].map(rotated => {
    const tileW = rotated ? size.height : size.width;
    const tileH = rotated ? size.width : size.height;
    const columns = Math.max(0, Math.floor((pw - margin * 2 + gap + 1e-8) / (tileW + gap)));
    const rows = Math.max(0, Math.floor((ph - margin * 2 + gap + 1e-8) / (tileH + gap)));
    return { columns, rows, count: columns * rows, rotated, tileW, tileH, gap,
      startX: (pw - columns * tileW - Math.max(0, columns - 1) * gap) / 2,
      startY: (ph - rows * tileH - Math.max(0, rows - 1) * gap) / 2 };
  });
  return candidates[1].count > candidates[0].count ? candidates[1] : candidates[0];
}

export function canvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(width)); c.height = Math.max(1, Math.round(height)); return c;
}

export async function loadPhoto(url: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = url; await img.decode();
  if (img.naturalWidth < 100 || img.naturalHeight < 100) throw new Error('图片太小，请选择至少 100 × 100 像素的照片');
  const ratio = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = canvas(img.naturalWidth * ratio, img.naturalHeight * ratio);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); return c;
}

export function cropTransform(source: HTMLCanvasElement, w: number, h: number, crop: Crop) {
  const angle = crop.rotate * Math.PI / 180;
  const co = Math.cos(angle), si = Math.sin(angle);
  const rotatedW = w * Math.abs(co) + h * Math.abs(si), rotatedH = w * Math.abs(si) + h * Math.abs(co);
  const scale = Math.max(rotatedW / source.width, rotatedH / source.height) * crop.zoom;
  const availX = Math.max(0, (source.width * scale - rotatedW) / 2), availY = Math.max(0, (source.height * scale - rotatedH) / 2);
  const tx = crop.x * availX, ty = crop.y * availY;
  return { angle, co, si, scale, availX, availY, dx: co * tx - si * ty, dy: si * tx + co * ty };
}

export function renderPhoto(source: HTMLCanvasElement, target: HTMLCanvasElement, crop: Crop, background: Background) {
  const ctx = target.getContext('2d')!; const { width: w, height: h } = target;
  ctx.clearRect(0, 0, w, h);
  if (background.bottom) { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, background.color); g.addColorStop(1, background.bottom); ctx.fillStyle = g; }
  else ctx.fillStyle = background.color || '#ffffff';
  ctx.fillRect(0, 0, w, h);
  const t = cropTransform(source, w, h, crop);
  ctx.save(); ctx.translate(w / 2 + t.dx, h / 2 + t.dy); ctx.rotate(t.angle); ctx.scale(t.scale * (crop.flip ? -1 : 1), t.scale);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(source, -source.width / 2, -source.height / 2); ctx.restore();
}

export function beautify(source: HTMLCanvasElement, beauty: Beauty): HTMLCanvasElement {
  if (!Object.values(beauty).some(Boolean)) return source;
  const c = canvas(source.width, source.height), ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
  let blur: Uint8ClampedArray | undefined;
  if (beauty.smooth > 0) {
    const b = canvas(c.width, c.height), bctx = b.getContext('2d', { willReadFrequently: true })!;
    bctx.filter = `blur(${Math.max(1, c.width / 240)}px)`; bctx.drawImage(source, 0, 0); blur = bctx.getImageData(0, 0, b.width, b.height).data;
  }
  const exposure = 1 + beauty.brightness * 0.004;
  const contrast = 1 + beauty.contrast * 0.004;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    const skin = r > 65 && r > b && cb > 75 && cb < 130 && cr > 132 && cr < 178;
    const mix = skin && blur ? beauty.smooth / 100 * 0.7 : 0;
    for (let k = 0; k < 3; k++) {
      const value = d[i + k] * (1 - mix) + (blur ? blur[i + k] : d[i + k]) * mix;
      const warmth = k === 0 ? beauty.warmth * 0.23 : k === 2 ? -beauty.warmth * 0.23 : 0;
      d[i + k] = clamp(((value - 128) * contrast + 128) * exposure + warmth, 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0); return c;
}

export function compositeMask(source: HTMLCanvasElement, mask: HTMLCanvasElement | null, feather: number): HTMLCanvasElement {
  if (!mask) return source;
  const c = canvas(source.width, source.height), ctx = c.getContext('2d')!;
  const m = canvas(source.width, source.height), mctx = m.getContext('2d')!;
  if (feather) mctx.filter = `blur(${feather * source.width / 750}px)`;
  mctx.drawImage(mask, 0, 0, m.width, m.height);
  ctx.drawImage(source, 0, 0); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(m, 0, 0); return c;
}

type Segmenter = { segment: (input: HTMLCanvasElement, cb: (result: { confidenceMasks?: { width: number; height: number; getAsFloat32Array: () => Float32Array }[] }) => void) => void };
let segmenterPromise: Promise<Segmenter> | null = null;
async function segmentWithMediaPipe(source: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks('/vision/wasm');
      return await ImageSegmenter.createFromOptions(vision, {
        baseOptions: { modelAssetPath: '/vision/selfie_segmenter.tflite', delegate: 'CPU' },
        runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true,
      });
    })().catch(e => { segmenterPromise = null; throw e; });
  }
  const segmenter = await segmenterPromise;
  const s = Math.min(1, 900 / Math.max(source.width, source.height));
  const input = canvas(source.width * s, source.height * s); input.getContext('2d')!.drawImage(source, 0, 0, input.width, input.height);
  return new Promise((resolve, reject) => {
    try {
      segmenter.segment(input, result => {
        try {
          const m = result.confidenceMasks?.[0]; if (!m) throw new Error('未能识别人像，请使用手动修整');
          const confidence = m.getAsFloat32Array();
          const small = canvas(m.width, m.height), ctx = small.getContext('2d')!, pixels = ctx.createImageData(m.width, m.height);
          let total = 0;
          for (let i = 0; i < confidence.length; i++) {
            const v = clamp((confidence[i] - 0.12) / 0.76, 0, 1), a = v * v * (3 - 2 * v);
            pixels.data[i * 4] = pixels.data[i * 4 + 1] = pixels.data[i * 4 + 2] = 255; pixels.data[i * 4 + 3] = Math.round(a * 255); total += a;
          }
          if (total / confidence.length < 0.025) throw new Error('未识别到清晰人像，请换一张正面照片或手动修整');
          ctx.putImageData(pixels, 0, 0);
          const full = canvas(source.width, source.height); full.getContext('2d')!.drawImage(small, 0, 0, full.width, full.height); resolve(full);
        } catch (error) { reject(error); }
      });
    } catch (error) { reject(error); }
  });
}

let cpuModelPromise: Promise<import('@tensorflow-models/body-pix').BodyPix> | null = null;
let graphicsAvailable: boolean | undefined;
async function segmentWithCpu(source: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  if (!cpuModelPromise) {
    cpuModelPromise = (async () => {
      const tf = await import('@tensorflow/tfjs-core');
      await import('@tensorflow/tfjs-backend-cpu');
      const bodyPix = await import('@tensorflow-models/body-pix');
      await tf.setBackend('cpu'); await tf.ready();
      return bodyPix.load({ architecture: 'MobileNetV1', outputStride: 16, multiplier: 0.5, quantBytes: 2, modelUrl: '/bodypix/model-stride16.json' });
    })().catch(e => { cpuModelPromise = null; throw e; });
  }
  const net = await cpuModelPromise;
  // Bound the CPU workload, retaining the full-resolution image for export.
  const s = Math.min(1, 640 / Math.max(source.width, source.height));
  const input = canvas(source.width * s, source.height * s); input.getContext('2d')!.drawImage(source, 0, 0, input.width, input.height);
  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  const result = await net.segmentPerson(input, { internalResolution: 'medium', segmentationThreshold: 0.55, flipHorizontal: false, maxDetections: 1 });
  const small = canvas(result.width, result.height), ctx = small.getContext('2d')!, pixels = ctx.createImageData(small.width, small.height);
  let total = 0;
  for (let i = 0; i < result.data.length; i++) {
    const a = result.data[i] ? 255 : 0; total += a;
    pixels.data[i * 4] = pixels.data[i * 4 + 1] = pixels.data[i * 4 + 2] = 255; pixels.data[i * 4 + 3] = a;
  }
  if (total / 255 / result.data.length < 0.025) throw new Error('未识别到清晰人像，请换一张正面照片或手动修整');
  // On a uniform backdrop, remove edge-connected background pixels that a
  // coarse person mask retained. Interior skin and clothing remain untouched.
  const rgb = input.getContext('2d')!.getImageData(0, 0, input.width, input.height).data;
  const sampleCoords = [[0.02, 0.02], [0.98, 0.02], [0.02, 0.25], [0.98, 0.25]];
  const samples = sampleCoords.map(([x, y]) => {
    const p = (Math.floor(y * input.height) * input.width + Math.floor(x * input.width)) * 4;
    return [rgb[p], rgb[p + 1], rgb[p + 2]];
  });
  const mean = [0, 1, 2].map(k => samples.reduce((sum, p) => sum + p[k], 0) / samples.length);
  const spread = Math.max(...samples.map(p => Math.hypot(p[0] - mean[0], p[1] - mean[1], p[2] - mean[2])));
  if (spread < 24) {
    const visited = new Uint8Array(result.data.length), queue = new Int32Array(result.data.length);
    let head = 0, tail = 0; const threshold = Math.max(40, spread + 27);
    const visit = (p: number) => {
      if (p < 0 || p >= visited.length || visited[p]) return;
      visited[p] = 1; const i = p * 4;
      if (Math.hypot(rgb[i] - mean[0], rgb[i + 1] - mean[1], rgb[i + 2] - mean[2]) <= threshold) {
        pixels.data[i + 3] = 0; queue[tail++] = p;
      }
    };
    for (let x = 0; x < input.width; x++) visit(x);
    for (let y = 0; y < input.height * 0.5; y++) { visit(y * input.width); visit((y + 1) * input.width - 1); }
    while (head < tail) {
      const p = queue[head++], x = p % input.width;
      if (x > 0) visit(p - 1); if (x < input.width - 1) visit(p + 1); visit(p - input.width); visit(p + input.width);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const full = canvas(source.width, source.height); full.getContext('2d')!.drawImage(small, 0, 0, full.width, full.height); return full;
}

export async function segmentPortrait(source: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  if (graphicsAvailable === undefined) {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      graphicsAvailable = !!gl; gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { graphicsAvailable = false; }
  }
  if (graphicsAvailable) {
    try { return await segmentWithMediaPipe(source); } catch { /* The local CPU model remains usable without graphics acceleration. */ }
  }
  return segmentWithCpu(source);
}

export function renderSheet(photo: HTMLCanvasElement, target: HTMLCanvasElement, paperW: number, paperH: number, layout: Layout, marks: boolean) {
  const ctx = target.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, target.width, target.height);
  const sx = target.width / paperW, sy = target.height / paperH;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  for (let r = 0; r < layout.rows; r++) for (let c = 0; c < layout.columns; c++) {
    const x = (layout.startX + c * (layout.tileW + layout.gap)) * sx;
    const y = (layout.startY + r * (layout.tileH + layout.gap)) * sy;
    const w = layout.tileW * sx, h = layout.tileH * sy;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2);
    if (layout.rotated) { ctx.rotate(Math.PI / 2); ctx.drawImage(photo, -h / 2, -w / 2, h, w); }
    else ctx.drawImage(photo, -w / 2, -h / 2, w, h);
    ctx.restore();
    if (marks) {
      ctx.save(); ctx.strokeStyle = '#9399a6'; ctx.lineWidth = Math.max(0.5, sx * 0.065);
      const offset = sx * 0.14, length = sx * Math.min(1.2, layout.gap / 2 + 0.25);
      ctx.beginPath();
      for (const [cx, cy, dx, dy] of [[x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1]]) {
        ctx.moveTo(cx + dx * offset, cy); ctx.lineTo(cx + dx * length, cy); ctx.moveTo(cx, cy + dy * offset); ctx.lineTo(cx, cy + dy * length);
      }
      ctx.stroke(); ctx.restore();
    }
  }
}

export function canvasBlob(c: HTMLCanvasElement, mime: string, quality = 0.97): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob(b => b ? resolve(b) : reject(new Error('图片导出失败，请重试')), mime, quality));
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}
export async function withDpi(blob: Blob, dpi: number, format: 'png' | 'jpeg'): Promise<Blob> {
  const raw = new Uint8Array(await blob.arrayBuffer());
  if (format === 'jpeg') {
    if (raw[2] === 0xff && raw[3] === 0xe0 && String.fromCharCode(...raw.slice(6, 10)) === 'JFIF') {
      raw[13] = 1; raw[14] = dpi >> 8; raw[15] = dpi & 255; raw[16] = dpi >> 8; raw[17] = dpi & 255; return new Blob([raw], { type: 'image/jpeg' });
    }
    const jfif = new Uint8Array([255,224,0,16,74,70,73,70,0,1,2,1,dpi>>8,dpi&255,dpi>>8,dpi&255,0,0]);
    return new Blob([raw.slice(0, 2), jfif, raw.slice(2)], { type: 'image/jpeg' });
  }
  const chunk = new Uint8Array(21), view = new DataView(chunk.buffer); view.setUint32(0, 9); chunk.set([112,72,89,115], 4);
  view.setUint32(8, Math.round(dpi / 0.0254)); view.setUint32(12, Math.round(dpi / 0.0254)); chunk[16] = 1; view.setUint32(17, crc32(chunk.slice(4, 17)));
  const parts: BlobPart[] = [raw.slice(0, 33), chunk]; let pos = 33;
  while (pos + 12 <= raw.length) { const length = new DataView(raw.buffer, raw.byteOffset + pos, 4).getUint32(0); const end = pos + length + 12; if (end > raw.length) throw new Error('PNG 文件格式不完整'); if (String.fromCharCode(...raw.slice(pos + 4, pos + 8)) !== 'pHYs') parts.push(raw.slice(pos, end)); pos = end; }
  return new Blob(parts, { type: 'image/png' });
}

export async function createPdf(c: HTMLCanvasElement, widthMm: number, heightMm: number): Promise<Blob> {
  const jpeg = new Uint8Array(await (await canvasBlob(c, 'image/jpeg', 0.99)).arrayBuffer());
  const encode = (s: string) => new TextEncoder().encode(s); const parts: Uint8Array[] = []; let offset = 0; const offsets = [0];
  const add = (s: string | Uint8Array) => { const data = typeof s === 'string' ? encode(s) : s; parts.push(data); offset += data.length; };
  const obj = (id: number, s: string) => { offsets[id] = offset; add(`${id} 0 obj\n${s}\nendobj\n`); };
  const w = (widthMm / 25.4 * 72).toFixed(5), h = (heightMm / 25.4 * 72).toFixed(5);
  add('%PDF-1.4\n%PhotoPrint\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = offset; add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); add(jpeg); add('\nendstream\nendobj\n');
  const content = `q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`; obj(5, `<< /Length ${encode(content).length} >>\nstream\n${content}endstream`);
  const xref = offset; add('xref\n0 6\n0000000000 65535 f \n'); for (let i = 1; i <= 5; i++) add(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
