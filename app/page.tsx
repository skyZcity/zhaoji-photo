'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Aperture, Upload, Download, Crop as CropIcon, Palette, Sparkles, ShieldCheck, CircleHelp, RotateCcw, RotateCw, FlipHorizontal2, Grid2X2, Move, ScanLine, Check, Plus, Minus, ImagePlus, Image as ImageIcon, Printer, Scissors, ChevronRight, FileImage, FileText, Loader2, Eraser, Paintbrush, Undo2, SlidersHorizontal, Maximize, CheckCheck } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { BACKGROUNDS, PHOTO_SIZES, DEFAULT_CROP, DEFAULT_BEAUTY, beautify, canvas, canvasBlob, clamp, compositeMask, computeLayout, createPdf, cropTransform, downloadBlob, loadPhoto, mmToPx, renderPhoto, renderSheet, segmentPortrait, withDpi } from '@/lib/photo-engine';
import type { Beauty, Crop, Background } from '@/lib/photo-engine';

function Range({ label, value, min = 0, max = 100, step = 1, suffix = '', onChange, disabled = false }: { label: string; value: number; min?: number; max?: number; step?: number; suffix?: string; onChange: (n: number) => void; disabled?: boolean }) {
  return <div className="range-field"><div className="field-line"><label>{label}</label><span>{Math.round(value * 10) / 10}{suffix}</span></div><Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={v => onChange(v[0])} disabled={disabled} /></div>;
}
function Toggle({ label, checked, onChange, id }: { label: string; checked: boolean; onChange: (v: boolean) => void; id: string }) {
  return <div className="toggle-row"><label htmlFor={id}>{label}</label><Switch id={id} checked={checked} onCheckedChange={onChange} /></div>;
}

export default function Home() {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState('示例人像');
  const [isDemo, setIsDemo] = useState(true);
  const [sizeId, setSizeId] = useState('one');
  const [crop, setCrop] = useState<Crop>(DEFAULT_CROP);
  const [beauty, setBeauty] = useState<Beauty>(DEFAULT_BEAUTY);
  const [tab, setTab] = useState('size');
  const [backgroundId, setBackgroundId] = useState('original');
  const [customColor, setCustomColor] = useState('#7799bb');
  const [mask, setMask] = useState<HTMLCanvasElement | null>(null);
  const [maskVersion, setMaskVersion] = useState(0);
  const [feather, setFeather] = useState(0.7);
  const [processing, setProcessing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [segmentStatus, setSegmentStatus] = useState<'idle' | 'ready' | 'manual' | 'error'>('idle');
  const [segmentError, setSegmentError] = useState('');
  const [brush, setBrush] = useState<'move' | 'erase' | 'restore'>('move');
  const [brushSize, setBrushSize] = useState(30);
  const [canUndoMask, setCanUndoMask] = useState(false);
  const [grid, setGrid] = useState(false);
  const [compare, setCompare] = useState(false);
  const [paperType, setPaperType] = useState('four');
  const [paperWidth, setPaperWidth] = useState(102);
  const [paperHeight, setPaperHeight] = useState(76);
  const [margin, setMargin] = useState(1);
  const [gap, setGap] = useState(1);
  const [marks, setMarks] = useState(true);
  const [dpi, setDpi] = useState(300);
  const [format, setFormat] = useState<'png' | 'jpeg' | 'pdf'>('jpeg');
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [readyDownload, setReadyDownload] = useState<{ url: string; name: string } | null>(null);
  const downloadUrlRef = useRef<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [brushCursor, setBrushCursor] = useState<{ x: number; y: number } | null>(null);
  const photoRef = useRef<HTMLCanvasElement>(null), sheetRef = useRef<HTMLCanvasElement>(null), inputRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef<HTMLCanvasElement | null>(null), loadSequence = useRef(0), segmentRun = useRef(0);
  const undoMask = useRef<HTMLCanvasElement | null>(null);
  const drag = useRef<{ x: number; y: number; crop: Crop; lastPoint?: { x: number; y: number } } | null>(null);
  const exportArea = useRef<HTMLElement>(null);
  const size = PHOTO_SIZES.find(s => s.id === sizeId)!;
  const background = useMemo<Background>(() => backgroundId === 'custom' ? { id: 'custom', name: '自定义', color: customColor } : BACKGROUNDS.find(b => b.id === backgroundId)!, [backgroundId, customColor]);
  const layout = useMemo(() => computeLayout(paperWidth, paperHeight, size, margin, gap), [paperWidth, paperHeight, size, margin, gap]);
  const toned = useMemo(() => source ? beautify(source, beauty) : null, [source, beauty]);
  const material = useMemo(() => toned ? (backgroundId === 'original' ? toned : compositeMask(toned, mask, feather)) : null, [toned, backgroundId, mask, maskVersion, feather]);
  const needsMask = backgroundId !== 'original' && !mask;
  const previewHeight = 660, previewWidth = Math.round(previewHeight * size.width / size.height);
  const renderCurrentPhoto = useCallback((highDpi = dpi) => {
    if (!material || !source) throw new Error('请先上传照片');
    const c = canvas(mmToPx(size.width, highDpi), mmToPx(size.height, highDpi)); renderPhoto(material, c, crop, background); return c;
  }, [material, source, size, dpi, crop, background]);

  const ingest = useCallback(async (url: string, name: string, demo: boolean) => {
    const current = ++loadSequence.current; ++segmentRun.current; setLoading(true); setProcessing(false);
    try {
      const img = await loadPhoto(url); if (current !== loadSequence.current) return;
      sourceRef.current = img; setSource(img); setFileName(name); setIsDemo(demo); setCrop({ ...DEFAULT_CROP }); setBeauty({ ...DEFAULT_BEAUTY }); setMask(null); setBackgroundId('original'); setSegmentStatus('idle'); setSegmentError(''); setBrush('move'); setCanUndoMask(false); undoMask.current = null;
      if (!demo) toast.success('照片已载入，可以开始调整');
    } catch (e) { if (current === loadSequence.current) toast.error(e instanceof Error ? e.message : '图片无法打开，请使用 JPG、PNG 或 WebP 格式'); }
    finally { if (current === loadSequence.current) setLoading(false); }
  }, []);
  useEffect(() => { void ingest('/demo-portrait.png', '示例人像', true); return () => { ++loadSequence.current; ++segmentRun.current; }; }, [ingest]);
  const upload = (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) { toast.error('请选择 JPG、PNG、WebP 或 AVIF 图片；HEIC 请先转为 JPG'); return; }
    if (file.size > 30 * 1024 * 1024) { toast.error('图片超过 30 MB，请压缩后重试'); return; }
    const url = URL.createObjectURL(file); void ingest(url, file.name, false).finally(() => URL.revokeObjectURL(url));
  };
  const runSegment = useCallback(async () => {
    const input = sourceRef.current; if (!input || processing) return;
    const current = ++segmentRun.current; setProcessing(true); setSegmentError('');
    try {
      const output = await segmentPortrait(input); if (current !== segmentRun.current || sourceRef.current !== input) return;
      setMask(output); setMaskVersion(v => v + 1); setSegmentStatus('ready'); setCanUndoMask(false); undoMask.current = null; toast.success('人像已识别，可切换背景或修整边缘');
    } catch (e) {
      if (current !== segmentRun.current) return;
      const message = e instanceof Error && /未识别|未能/.test(e.message) ? e.message : '暂时无法自动抠图，请检查网络后重试，或使用手动画笔修整。';
      setSegmentStatus('error'); setSegmentError(message); toast.error(message);
    } finally { if (current === segmentRun.current) setProcessing(false); }
  }, [processing]);
  const chooseBackground = (value: string) => { setBackgroundId(value); if (value !== 'original' && !mask && !processing) void runSegment(); };
  const chooseBrush = (value: 'move' | 'erase' | 'restore') => {
    if (!source || processing) return;
    if (value !== 'move' && !mask) { const m = canvas(source.width, source.height); const ctx = m.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, m.width, m.height); setMask(m); setSegmentStatus('manual'); }
    if (value !== 'move' && backgroundId === 'original') setBackgroundId('blue');
    setBrush(value); setTab(value === 'move' ? tab : 'background');
  };

  useEffect(() => {
    if (!source || !material || !photoRef.current || !sheetRef.current) return;
    const frame = requestAnimationFrame(() => {
      const c = photoRef.current!, sheet = sheetRef.current!;
      renderPhoto(compare ? source : material, c, crop, compare ? BACKGROUNDS[0] : background);
      const photo = canvas(previewWidth, previewHeight); renderPhoto(material, photo, crop, background);
      renderSheet(photo, sheet, paperWidth, paperHeight, layout, marks);
    });
    return () => cancelAnimationFrame(frame);
  }, [source, material, crop, background, compare, size, layout, marks, paperWidth, paperHeight, previewWidth]);

  const pointerLocation = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget, rect = c.getBoundingClientRect(); const t = cropTransform(source!, c.width, c.height, crop);
    const x = (e.clientX - rect.left) / rect.width * c.width - c.width / 2 - t.dx, y = (e.clientY - rect.top) / rect.height * c.height - c.height / 2 - t.dy;
    return { x: source!.width / 2 + (t.co * x + t.si * y) / t.scale * (crop.flip ? -1 : 1), y: source!.height / 2 + (-t.si * x + t.co * y) / t.scale, radius: brushSize / 2 * c.width / rect.width / t.scale };
  };
  const paintAt = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!source || !mask || brush === 'move') return;
    const p = pointerLocation(e), ctx = mask.getContext('2d')!;
    ctx.save(); ctx.globalCompositeOperation = brush === 'erase' ? 'destination-out' : 'source-over'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = p.radius * 2; ctx.lineCap = 'round';
    if (drag.current?.lastPoint) { ctx.beginPath(); ctx.moveTo(drag.current.lastPoint.x, drag.current.lastPoint.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    if (drag.current) drag.current.lastPoint = p; setMaskVersion(v => v + 1);
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!source || loading || processing) return;
    e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, crop: { ...crop } };
    if (brush !== 'move' && mask) { const previous = canvas(mask.width, mask.height); previous.getContext('2d')!.drawImage(mask, 0, 0); undoMask.current = previous; setCanUndoMask(true); paintAt(e); }
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect(); setBrushCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    if (!drag.current || !source) return;
    if (brush !== 'move') { paintAt(e); return; }
    const t = cropTransform(source, e.currentTarget.width, e.currentTarget.height, drag.current.crop);
    const dx = (e.clientX - drag.current.x) * e.currentTarget.width / rect.width, dy = (e.clientY - drag.current.y) * e.currentTarget.height / rect.height;
    setCrop({ ...drag.current.crop, x: clamp(drag.current.crop.x + (t.co * dx + t.si * dy) / Math.max(1, t.availX), -1, 1), y: clamp(drag.current.crop.y + (-t.si * dx + t.co * dy) / Math.max(1, t.availY), -1, 1) });
  };
  const reset = () => { setCrop({ ...DEFAULT_CROP }); setBeauty({ ...DEFAULT_BEAUTY }); setBackgroundId('original'); setMask(null); setBrush('move'); setSegmentStatus('idle'); setCanUndoMask(false); setSegmentError(''); toast.success('已恢复原始照片与调整参数'); };
  const updateCrop = (key: keyof Crop, value: number | boolean) => setCrop(v => ({ ...v, [key]: value }));
  const updateBeauty = (key: keyof Beauty, value: number) => setBeauty(v => ({ ...v, [key]: value }));
  const qualityDpi = source ? Math.floor(dpi / cropTransform(source, mmToPx(size.width, dpi), mmToPx(size.height, dpi), crop).scale) : 0;

  const exportFile = async (single: boolean) => {
    if (!source || needsMask || processing || loading) { toast.error('请先完成照片处理再导出'); return; }
    if (!single && !layout.count) { toast.error('当前相纸放不下照片，请减小边距或调整相纸尺寸'); return; }
    setExporting(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 30));
      const photo = renderCurrentPhoto(); let output = photo;
      if (!single) { output = canvas(mmToPx(paperWidth, dpi), mmToPx(paperHeight, dpi)); renderSheet(photo, output, paperWidth, paperHeight, layout, marks); }
      const exportFormat = single && format === 'pdf' ? 'jpeg' : format;
      const blob = exportFormat === 'pdf' ? await createPdf(output, paperWidth, paperHeight) : await withDpi(await canvasBlob(output, `image/${exportFormat}`), dpi, exportFormat);
      const base = fileName.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*]/g, '').slice(0, 60);
      const name = `照集_${base}_${size.name}_${single ? '单张' : `${paperWidth}x${paperHeight}mm排版`}_${dpi}dpi.${exportFormat === 'jpeg' ? 'jpg' : exportFormat}`;
      if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
      const url = URL.createObjectURL(blob); downloadUrlRef.current = url; setReadyDownload({ url, name });
      downloadBlob(blob, name);
      toast.success(`${single ? '单张证件照' : '相纸排版'}已导出${exportFormat === 'pdf' ? '，打印时请选择实际大小' : ''}`);
    } catch (e) { toast.error(e instanceof Error ? e.message : '导出失败，请重试'); }
    finally { setExporting(false); }
  };
  const printSheet = async () => {
    if (!source || needsMask || !layout.count || processing) return;
    setExporting(true);
    try {
      const photo = renderCurrentPhoto(); const c = canvas(mmToPx(paperWidth, dpi), mmToPx(paperHeight, dpi)); renderSheet(photo, c, paperWidth, paperHeight, layout, marks);
      const data = c.toDataURL('image/jpeg', 0.98), frame = document.createElement('iframe'); frame.style.cssText = 'position:fixed;width:1px;height:1px;bottom:0;left:0;border:0;opacity:0'; frame.title = '证件照打印'; document.body.appendChild(frame);
      const doc = frame.contentDocument; if (!doc) throw new Error('浏览器未能打开打印视图，请导出 PDF 后打印');
      doc.open(); doc.write(`<!doctype html><html lang="zh-CN"><head><title>照集 证件照打印</title><style>@page{size:${paperWidth}mm ${paperHeight}mm;margin:0}html,body{margin:0;padding:0;width:${paperWidth}mm;height:${paperHeight}mm}img{display:block;width:${paperWidth}mm;height:${paperHeight}mm;max-width:none}</style></head><body><img alt="证件照排版" src="${data}"></body></html>`); doc.close();
      await doc.querySelector('img')!.decode(); frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => frame.remove(), 120000);
    } catch (e) { toast.error(e instanceof Error ? e.message : '无法打开打印，请使用 PDF 导出'); }
    finally { setExporting(false); }
  };

  // Agent tools act on the same visible editing state; photos never leave this page.
  const stateSnapshot = useRef({ sizeId, backgroundId, paperWidth, paperHeight, margin, gap, dpi, crop, beauty, hasPhoto: !!source, isDemo, count: layout.count });
  stateSnapshot.current = { sizeId, backgroundId, paperWidth, paperHeight, margin, gap, dpi, crop, beauty, hasPhoto: !!source, isDemo, count: layout.count };
  useEffect(() => {
    type Context = { registerTool: (tool: { name: string; title: string; description: string; inputSchema: object; annotations: object; execute: (input: unknown) => unknown }, options: { signal: AbortSignal }) => unknown };
    const context = (document as Document & { modelContext?: Context }).modelContext; if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    const tools = [
      { name: 'read_photo_layout', title: '查看证件照设置', description: 'Read current photo size, paper size, crop and printable photo count. Does not expose photo pixels.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true }, execute: () => ({ ...stateSnapshot.current }) },
      { name: 'configure_photo_layout', title: '设置证件照排版', description: 'Set one-inch or two-inch photo size and print DPI on this page. Does not download or print.', inputSchema: { type: 'object', properties: { size: { type: 'string', enum: ['one', 'two'] }, dpi: { type: 'number', enum: [300, 600] } }, required: ['size'], additionalProperties: false }, annotations: { readOnlyHint: false }, execute: async (input: unknown) => {
        if (!input || typeof input !== 'object') throw new Error('Invalid input');
        const p = input as Record<string, unknown>;
        if (Object.keys(p).some(k => !['size', 'dpi'].includes(k)) || !['one', 'two'].includes(String(p.size)) || (p.dpi !== undefined && p.dpi !== 300 && p.dpi !== 600)) throw new Error('Invalid size or DPI');
        setSizeId(String(p.size)); if (p.dpi) setDpi(Number(p.dpi));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return { ...stateSnapshot.current };
      } },
    ];
    for (const tool of tools) { try { Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch(() => {}); } catch { /* WebMCP is optional. */ } }
    return () => lifecycle.abort();
  }, []);

  useEffect(() => {
    setReadyDownload(null);
    if (downloadUrlRef.current) { URL.revokeObjectURL(downloadUrlRef.current); downloadUrlRef.current = null; }
  }, [source, sizeId, dpi, format, crop, beauty, backgroundId, customColor, maskVersion, feather, paperWidth, paperHeight, margin, gap, marks, exportOpen]);
  useEffect(() => () => { if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current); }, []);

  const blocked = !source || loading || processing || needsMask || exporting;
  return <div className="app-shell" onDragOver={e => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) setDragOver(true); }} onDrop={e => { e.preventDefault(); setDragOver(false); upload(e.dataTransfer.files[0]); }}>
    <Toaster position="top-center" theme="light" richColors />
    <input ref={inputRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="上传证件照原图" onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} />
    {dragOver && <div className="drop-overlay" onDragLeave={() => setDragOver(false)}><ImagePlus size={52} /><h2>松开鼠标，载入你的照片</h2><p>JPG、PNG、WebP、AVIF · 最大 30 MB</p></div>}
    <header className="site-header"><div className="brand"><div className="brand-icon"><ScanLine size={25} strokeWidth={1.8} /></div><span>照集<span className="brand-separator">/</span><small>证件照工作台</small></span></div><div className="header-actions"><span className="privacy"><ShieldCheck size={16} />照片仅在本机处理</span><button className="help-button" onClick={() => setHelpOpen(true)}><CircleHelp size={18} /><span>使用指南</span></button><button className="button secondary compact mobile-upload" onClick={() => inputRef.current?.click()}><Upload size={16} />上传照片</button><button className="button primary compact header-export" onClick={() => setExportOpen(true)} disabled={!source}><Download size={16} />导出照片</button></div></header>
    <main className="main-content">
      <div className="workspace-heading"><div><div className="eyebrow">PHOTO STUDIO <span>01</span></div><h1>制作你的证件照<span className="heading-dot">.</span></h1></div><div className="steps"><div className="step done"><span><Check size={14} /></span>上传照片</div><i /><div className="step active"><span>2</span>调整照片</div><i /><div className="step"><span>3</span>排版与导出</div></div></div>
      <div className="workspace-grid">
        <aside className="controls-panel panel">
          <button className="upload-zone" onClick={() => inputRef.current?.click()} disabled={loading}><span className="upload-symbol"><Upload size={22} /></span><strong>{loading ? '正在载入照片…' : '上传你的照片'}</strong><span>点击选择，或将图片拖到这里</span><small>JPG / PNG / WebP / AVIF · ≤ 30 MB</small></button>
          <div className="source-status"><span className="file-icon"><ImageIcon size={17} /></span><span title={fileName}>{isDemo ? '正在使用示例人像' : fileName}</span>{isDemo && <span className="tag">示例</span>}{!isDemo && <button className="text-button" onClick={() => void ingest('/demo-portrait.png', '示例人像', true)}>示例</button>}</div>
          <Tabs value={tab} onValueChange={v => { setTab(v); if (v !== 'background') setBrush('move'); }} className="editor-tabs"><TabsList className="editor-tab-list"><TabsTrigger value="size"><CropIcon />尺寸</TabsTrigger><TabsTrigger value="background"><Palette />背景</TabsTrigger><TabsTrigger value="beauty"><Sparkles />美化</TabsTrigger></TabsList>
            <TabsContent value="size" className="controls-content"><div className="section-label">证件照尺寸</div><RadioGroup value={sizeId} onValueChange={v => { setSizeId(v); setCrop({ ...DEFAULT_CROP }); }} className="size-options">{PHOTO_SIZES.map(s => <label key={s.id} className={`size-option ${s.id === sizeId ? 'selected' : ''}`} htmlFor={`size-${s.id}`}><span className={`size-outline ${s.id}`} /><span><strong>{s.name}证件照</strong><small>{s.width} × {s.height} mm</small></span><RadioGroupItem id={`size-${s.id}`} value={s.id} /></label>)}</RadioGroup>
              <div className="pixel-info"><span>单张输出像素</span><strong>{mmToPx(size.width, dpi)} × {mmToPx(size.height, dpi)} px</strong></div><div className="section-divider" />
              <div className="section-label with-icon"><SlidersHorizontal size={16} />构图调整</div><Range label="缩放" value={Math.round(crop.zoom * 100)} min={100} max={300} suffix="%" onChange={v => updateCrop('zoom', v / 100)} /><details className="position-details"><summary>位置微调</summary><Range label="水平位置" value={Math.round(crop.x * 100)} min={-100} max={100} onChange={v => updateCrop('x', v / 100)} /><Range label="垂直位置" value={Math.round(crop.y * 100)} min={-100} max={100} onChange={v => updateCrop('y', v / 100)} /></details><Range label="角度微调" value={((crop.rotate + 45) % 90 + 90) % 90 - 45} min={-15} max={15} suffix="°" onChange={v => updateCrop('rotate', Math.round(crop.rotate / 90) * 90 + v)} />
              <Toggle label="显示构图辅助线" id="grid-switch" checked={grid} onChange={setGrid} /><p className="field-note">拖动照片调整位置，让头部居中、双肩水平。</p>
            </TabsContent>
            <TabsContent value="background" className="controls-content"><div className="section-label">选择背景色</div><RadioGroup value={backgroundId} onValueChange={chooseBackground} className="background-options">{BACKGROUNDS.map(b => <label key={b.id} className={`background-option ${backgroundId === b.id ? 'selected' : ''}`} htmlFor={`bg-${b.id}`}><span className={`swatch ${b.id === 'original' ? 'checker' : ''}`} style={{ background: b.bottom ? `linear-gradient(${b.color},${b.bottom})` : b.color || undefined }}><RadioGroupItem id={`bg-${b.id}`} value={b.id} className="sr-only" />{backgroundId === b.id && <Check size={17} style={{ color: ['white', 'gray', 'original'].includes(b.id) ? '#5149e9' : 'white' }} />}</span><span>{b.name}</span></label>)}<label className={`background-option ${backgroundId === 'custom' ? 'selected' : ''}`} htmlFor="bg-custom"><span className="swatch custom-swatch" style={{ backgroundColor: customColor }}><RadioGroupItem id="bg-custom" value="custom" className="sr-only" />{backgroundId === 'custom' ? <Check size={17} /> : <Plus size={17} />}</span><span>自定义</span></label></RadioGroup>
              {backgroundId === 'custom' && <div className="custom-color"><label htmlFor="color-picker">背景颜色</label><input id="color-picker" type="color" value={customColor} onChange={e => setCustomColor(e.target.value)} /><span>{customColor.toUpperCase()}</span></div>}
              <div className={`ai-status ${segmentStatus === 'error' ? 'error' : ''}`}>{processing ? <Loader2 size={16} className="spin" /> : segmentStatus === 'ready' ? <CheckCheck size={16} /> : <ScanLine size={16} />}<span>{processing ? '正在识别人像，请稍候…' : segmentStatus === 'ready' ? '人像已识别，背景可自由切换' : segmentStatus === 'manual' ? '已进入手动修整' : '选择背景后，自动识别人像'}</span></div>{segmentError && <p className="error-text">{segmentError}</p>}
              <button className="button secondary full" disabled={processing || !source} onClick={() => { if (backgroundId === 'original') setBackgroundId('blue'); void runSegment(); }}><ScanLine size={16} />{mask ? '重新自动抠图' : '自动识别人像'}</button>
              <div className="section-divider" /><div className="section-label">边缘修整</div><div className="brush-tools"><button className={brush === 'move' ? 'selected' : ''} onClick={() => chooseBrush('move')} disabled={processing}><Move size={17} />移动</button><button className={brush === 'erase' ? 'selected' : ''} onClick={() => chooseBrush('erase')} disabled={processing}><Eraser size={17} />擦除</button><button className={brush === 'restore' ? 'selected' : ''} onClick={() => chooseBrush('restore')} disabled={processing}><Paintbrush size={17} />恢复</button></div>{brush !== 'move' && <Range label="画笔大小" value={brushSize} min={6} max={100} suffix=" px" onChange={setBrushSize} />}<Range label="边缘柔和" value={feather} min={0} max={3} step={0.1} onChange={setFeather} /><button className="text-button undo-brush" disabled={!canUndoMask || processing} onClick={() => { if (undoMask.current) { setMask(undoMask.current); setMaskVersion(v => v + 1); setCanUndoMask(false); } }}><Undo2 size={15} />撤销上一笔</button><p className="field-note">发丝、衣服边缘可用小画笔修整。渐变背景适合日常使用，正式证件请核对底色要求。</p>
            </TabsContent>
            <TabsContent value="beauty" className="controls-content"><div className="section-label">自然美化</div><button className="natural-preset" onClick={() => { setBeauty({ smooth: 25, brightness: 10, warmth: 0, contrast: 4 }); toast.success('已应用自然美化，可继续微调'); }}><span><Sparkles size={19} /><strong>自然一点，恰到好处</strong></span><small>轻柔肤色 · 适度提亮</small><span className="preset-apply">一键应用</span></button><Range label="轻柔磨皮" value={beauty.smooth} onChange={v => updateBeauty('smooth', v)} /><Range label="亮度" value={beauty.brightness} min={-40} max={60} onChange={v => updateBeauty('brightness', v)} /><Range label="对比度" value={beauty.contrast} min={-40} max={50} onChange={v => updateBeauty('contrast', v)} /><Range label="冷暖" value={beauty.warmth} min={-50} max={50} onChange={v => updateBeauty('warmth', v)} /><button className="button secondary full" onClick={() => setBeauty({ ...DEFAULT_BEAUTY })}><RotateCcw size={15} />重置美化</button><div className="gentle-note"><ShieldCheck size={17} /><p>保留自然五官和脸型。用于正式证件时，请核对办理机构对修图的要求。</p></div></TabsContent>
          </Tabs>
        </aside>
        <section className="portrait-panel panel"><div className="panel-heading"><h2>照片预览</h2><span className="pill">{size.name} · {size.width} × {size.height} mm</span></div>
          <div className="photo-stage"><div className="stage-label"><span className="tiny-cross" />{isDemo ? '示例人像' : '当前照片'}<span>{compare ? '原图对比' : '实时预览'}</span></div><div className="portrait-measure"><div className="measure-top"><span>{size.width} mm</span></div><div className="portrait-frame" style={{ aspectRatio: `${size.width} / ${size.height}` }}><canvas ref={photoRef} width={previewWidth} height={previewHeight} aria-label="证件照裁切预览，拖动照片调整构图" role="img" style={{ cursor: brush === 'move' ? 'grab' : 'crosshair' }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }} onPointerLeave={() => setBrushCursor(null)} />{grid && <div className="crop-guides" aria-hidden="true"><i /><i /><b /><b /><span /></div>}{brush !== 'move' && brushCursor && <span className="brush-cursor" style={{ left: brushCursor.x, top: brushCursor.y, width: brushSize, height: brushSize }} />}{(loading || processing) && <div className="photo-loading"><Loader2 className="spin" size={26} /><span>{loading ? '载入照片中' : '正在识别人像'}</span></div>}<span className="frame-corner tl" /><span className="frame-corner tr" /><span className="frame-corner bl" /><span className="frame-corner br" /></div><div className="measure-side"><span>{size.height} mm</span></div></div>
          <span className="drag-hint"><Move size={14} />{brush === 'erase' ? '在照片上涂抹，擦除背景' : brush === 'restore' ? '在照片上涂抹，恢复人像' : '拖动照片，调整构图'}</span></div>
          <div className="photo-toolbar"><div><button title="向左旋转 90 度" aria-label="向左旋转90度" onClick={() => setCrop(c => ({ ...c, rotate: c.rotate - 90, x: 0, y: 0 }))}><RotateCcw size={18} /></button><button title="向右旋转 90 度" aria-label="向右旋转90度" onClick={() => setCrop(c => ({ ...c, rotate: c.rotate + 90, x: 0, y: 0 }))}><RotateCw size={18} /></button><button title="水平翻转" aria-label="水平翻转" className={crop.flip ? 'active' : ''} onClick={() => updateCrop('flip', !crop.flip)}><FlipHorizontal2 size={18} /></button><span className="toolbar-divider" /><button title="构图辅助线" aria-label="构图辅助线" className={grid ? 'active' : ''} onClick={() => setGrid(!grid)}><Grid2X2 size={18} /></button></div><button className={`compare-button ${compare ? 'active' : ''}`} aria-pressed={compare} onClick={() => setCompare(v => !v)}><ImageIcon size={15} />{compare ? '返回效果' : '原图对比'}</button></div>
          <div className="zoom-toolbar"><button aria-label="缩小" disabled={crop.zoom <= 1} onClick={() => updateCrop('zoom', clamp(crop.zoom - 0.1, 1, 3))}><Minus size={16} /></button><Slider aria-label="预览缩放" min={100} max={300} value={[Math.round(crop.zoom * 100)]} onValueChange={v => updateCrop('zoom', v[0] / 100)} /><button aria-label="放大" disabled={crop.zoom >= 3} onClick={() => updateCrop('zoom', clamp(crop.zoom + 0.1, 1, 3))}><Plus size={16} /></button><span>{Math.round(crop.zoom * 100)}%</span><button className="reset-composition" aria-label="重置构图" title="重置构图" onClick={() => setCrop({ ...DEFAULT_CROP })}><Maximize size={16} /></button></div>
          <div className="preview-footer"><span><span className="quality-dot" />{source ? `${source.width} × ${source.height} px` : '等待照片'}{isDemo ? ' · 示例' : ''}</span><button className="text-button" onClick={reset} disabled={!source || processing || loading}><RotateCcw size={13} />重置全部</button></div>
        </section>
        <section className="print-panel panel" ref={exportArea}><div className="panel-heading"><h2>相纸排版</h2><span className="live-label"><span />实时同步</span></div><div className="paper-stage"><div className="paper-top-label"><span>{paperType === 'four' ? '4 寸相纸' : '自定义相纸'}</span><span>{paperWidth} × {paperHeight} mm</span></div><div className="paper-sheet" style={{ aspectRatio: `${paperWidth}/${paperHeight}` }}><canvas ref={sheetRef} width={900} height={Math.round(900 * paperHeight / paperWidth)} aria-label={`${paperWidth}乘${paperHeight}毫米相纸，${layout.count}张${size.name}照片排版预览`} role="img" />{!layout.count && <div className="paper-empty"><Scissors size={28} /><p>当前尺寸放不下照片</p><small>请调整相纸或边距</small></div>}</div><div className="sheet-summary"><span><Grid2X2 size={15} />{layout.count} 张{size.name}照</span><span>{layout.rotated ? '自动旋转排版' : '自动居中排版'}</span></div></div>
          <div className="print-settings"><div className="field-line"><label htmlFor="paper-type">相纸尺寸</label><Select value={paperType} onValueChange={v => { setPaperType(v); if (v === 'four') { setPaperWidth(102); setPaperHeight(76); } }}><SelectTrigger id="paper-type" className="paper-select"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="four">4 寸 · 102 × 76 mm</SelectItem><SelectItem value="custom">自定义尺寸</SelectItem></SelectContent></Select></div>{paperType === 'custom' && <div className="custom-paper"><label>宽度 (mm)<input type="number" aria-label="相纸宽度毫米" value={paperWidth} min={40} max={220} step={0.1} onChange={e => setPaperWidth(clamp(Number(e.target.value) || 40, 40, 220))} /></label><span>×</span><label>高度 (mm)<input type="number" aria-label="相纸高度毫米" value={paperHeight} min={40} max={300} step={0.1} onChange={e => setPaperHeight(clamp(Number(e.target.value) || 40, 40, 300))} /></label></div>}
            <div className="paper-controls"><Range label="相纸边距" value={margin} min={0} max={10} step={0.5} suffix=" mm" onChange={setMargin} /><Range label="照片间距" value={gap} min={0} max={6} step={0.5} suffix=" mm" onChange={setGap} /></div><Toggle label="添加裁切标记" id="cut-marks" checked={marks} onChange={setMarks} /><div className="field-line dpi-line"><label>导出精度</label><RadioGroup value={String(dpi)} onValueChange={v => setDpi(Number(v))} className="dpi-options">{[300, 600].map(d => <label key={d} className={dpi === d ? 'selected' : ''} htmlFor={`dpi-${d}`}><RadioGroupItem id={`dpi-${d}`} value={String(d)} className="sr-only" />{d} DPI</label>)}</RadioGroup></div>
            <div className="export-spec"><span>排版输出</span><strong>{mmToPx(paperWidth, dpi)} × {mmToPx(paperHeight, dpi)} px</strong></div>{source && qualityDpi < 250 && <p className="quality-warning">当前裁切约 {qualityDpi} DPI，建议上传更清晰的照片或减小缩放。</p>}{needsMask && !processing && <p className="quality-warning">请完成自动抠图或手动修整后再导出换底效果。</p>}
            <button className="button primary export-main" onClick={() => setExportOpen(true)} disabled={blocked || !layout.count}><Download size={18} />导出打印排版<span>{layout.count} 张</span></button><div className="secondary-export"><button onClick={() => void exportFile(true)} disabled={blocked}><FileImage size={15} />下载单张</button><span /><button onClick={() => void printSheet()} disabled={blocked || !layout.count}><Printer size={15} />直接打印</button></div>
          </div><div className="print-tip"><Printer size={16} /><p>打印请选择<strong>实际大小 / 100%</strong>，关闭“适应纸张”和无边距放大，确保每张尺寸准确。</p></div>
        </section>
      </div>
      <footer className="workspace-footer"><span><ShieldCheck size={14} />照片不上传服务器，关闭页面后自动释放</span><span>一寸 25 × 35 mm<span className="footer-dot">·</span>二寸 35 × 49 mm<span className="footer-dot">·</span>无水印导出</span></footer>
    </main>
    <Dialog open={exportOpen} onOpenChange={setExportOpen}><DialogContent className="export-dialog"><DialogHeader><span className="dialog-icon"><Download size={23} /></span><DialogTitle>把好照片，带到纸上</DialogTitle><DialogDescription>{size.name}证件照 · {paperWidth} × {paperHeight} mm 相纸 · 共 {layout.count} 张</DialogDescription></DialogHeader><RadioGroup value={format} onValueChange={v => setFormat(v as typeof format)} className="format-options">{[{ id: 'jpeg', label: 'JPG 图片', note: '冲印店 / 手机相册', icon: FileImage }, { id: 'png', label: 'PNG 图片', note: '无损保存', icon: ImageIcon }, { id: 'pdf', label: 'PDF 文档', note: '按实物尺寸打印', icon: FileText }].map(f => <label className={format === f.id ? 'selected' : ''} key={f.id} htmlFor={`format-${f.id}`}><f.icon size={24} /><strong>{f.label}</strong><small>{f.note}</small><RadioGroupItem id={`format-${f.id}`} value={f.id} className="sr-only" /></label>)}</RadioGroup><div className="export-detail"><span>打印精度</span><strong>{dpi} DPI</strong><span>图片尺寸</span><strong>{mmToPx(paperWidth, dpi)} × {mmToPx(paperHeight, dpi)} px</strong><span>裁切标记</span><strong>{marks ? '已添加' : '未添加'}</strong></div>{isDemo && <p className="demo-export-note">当前为示例人像，制作本人证件照请先上传照片。</p>}<p className="field-note">{format === 'pdf' ? 'PDF 已写入准确页面尺寸，打印时选择“实际大小”。' : '图片已写入所选 DPI 信息；冲印时仍需告知店家相纸尺寸，并关闭自动缩放。'}</p><button className="button primary full large" disabled={blocked || !layout.count} onClick={() => void exportFile(false)}>{exporting ? <Loader2 className="spin" size={18} /> : <Download size={18} />}下载 {format.toUpperCase()} 排版文件</button>{readyDownload && <a className="ready-download" href={readyDownload.url} download={readyDownload.name}>文件已准备好 · 点击保存到本机</a>}<button className="text-button center" disabled={blocked} onClick={() => void exportFile(true)}>只下载一张证件照{format === 'pdf' ? '（JPG）' : ''}</button></DialogContent></Dialog>
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}><DialogContent className="help-dialog"><DialogHeader><DialogTitle>制作与打印指南</DialogTitle><DialogDescription>从原图到相纸，按这四步完成。</DialogDescription></DialogHeader><ol className="help-list"><li><span>1</span><div><h3>上传一张正面照片</h3><p>选择光线均匀、面部清晰的原图，完整露出头顶和双肩。支持 JPG、PNG、WebP、AVIF，最大 30 MB。手机 HEIC 请先转为 JPG。</p></div></li><li><span>2</span><div><h3>裁切、换底、自然美化</h3><p>选择一寸或二寸，拖动和缩放调整构图。“背景”页可识别人像并换底；首次使用需要加载识别模型。必要时用擦除和恢复画笔修整。</p></div></li><li><span>3</span><div><h3>确认相纸实际尺寸</h3><p>默认四寸按 102 × 76 mm 排版，1 mm 边距和间距时可排 6 张一寸或 4 张二寸。若相纸标注 101.6 × 76.2 mm 或其他尺寸，请选择自定义输入。不同打印机的不可打印边距不同，请按设备调整。</p></div></li><li><span>4</span><div><h3>按 100% 实际大小打印</h3><p>建议导出 PDF；在打印对话框选择相同纸张、实际大小或 100%，关闭页眉页脚、适应纸张和无边距自动放大。先试打并用尺子核对。</p></div></li></ol><div className="gentle-note"><ShieldCheck size={18} /><p>照片、美化和抠图均在本机处理，不上传照片。自动抠图会根据浏览器选择本地识别方式；首次使用需要加载模型，复杂发丝可能需要手动修整。尺寸及修图要求以办理机构为准。</p></div></DialogContent></Dialog>
  </div>;
}
