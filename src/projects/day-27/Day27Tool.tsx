import React, { useState, useMemo, useEffect } from 'react';
import {
  LayoutGrid,
  Plus,
  Minus,
  Trash2,
  Copy,
  Check,
  Download,
  Eye,
  Pencil,
  Sparkles,
  RotateCcw,
  Monitor,
  Tablet,
  Smartphone,
  Code2,
  Link2,
  Unlink2,
  Layers,
  AlertCircle,
} from 'lucide-react';

interface GridArea {
  id: string;
  name: string;
  rowStart: number; // 0-indexed
  colStart: number; // 0-indexed
  rowSpan: number;
  colSpan: number;
  colorIdx: number;
}

type AlignValue = 'stretch' | 'start' | 'center' | 'end';
type CanvasMode = 'design' | 'preview';
type ViewportSize = 'desktop' | 'tablet' | 'mobile';
type CodeFormat = 'css' | 'tailwind';

interface AreaColor {
  name: string;
  bg: string;
  border: string;
  text: string;
  badge: string;
  hex: string;
}

const AREA_COLORS: AreaColor[] = [
  {
    name: 'Emerald',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/50',
    text: 'text-emerald-300',
    badge: 'bg-emerald-500/25 text-emerald-200',
    hex: '#10b981',
  },
  {
    name: 'Cyan',
    bg: 'bg-cyan-500/15',
    border: 'border-cyan-500/50',
    text: 'text-cyan-300',
    badge: 'bg-cyan-500/25 text-cyan-200',
    hex: '#06b6d4',
  },
  {
    name: 'Violet',
    bg: 'bg-violet-500/15',
    border: 'border-violet-500/50',
    text: 'text-violet-300',
    badge: 'bg-violet-500/25 text-violet-200',
    hex: '#8b5cf6',
  },
  {
    name: 'Amber',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/50',
    text: 'text-amber-300',
    badge: 'bg-amber-500/25 text-amber-200',
    hex: '#f59e0b',
  },
  {
    name: 'Rose',
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/50',
    text: 'text-rose-300',
    badge: 'bg-rose-500/25 text-rose-200',
    hex: '#f43f5e',
  },
  {
    name: 'Sky',
    bg: 'bg-sky-500/15',
    border: 'border-sky-500/50',
    text: 'text-sky-300',
    badge: 'bg-sky-500/25 text-sky-200',
    hex: '#0ea5e9',
  },
  {
    name: 'Fuchsia',
    bg: 'bg-fuchsia-500/15',
    border: 'border-fuchsia-500/50',
    text: 'text-fuchsia-300',
    badge: 'bg-fuchsia-500/25 text-fuchsia-200',
    hex: '#d946ef',
  },
  {
    name: 'Lime',
    bg: 'bg-lime-500/15',
    border: 'border-lime-500/50',
    text: 'text-lime-300',
    badge: 'bg-lime-500/25 text-lime-200',
    hex: '#84cc16',
  },
];

interface GridPreset {
  id: string;
  label: string;
  cols: string[];
  rows: string[];
  colGap: number;
  rowGap: number;
  areas: GridArea[];
}

const PRESETS: GridPreset[] = [
  {
    id: 'saas-dashboard',
    label: 'SaaS Dashboard',
    cols: ['200px', '1fr', '1fr', '240px'],
    rows: ['56px', '110px', '1fr', '52px'],
    colGap: 12,
    rowGap: 12,
    areas: [
      { id: 'a1', name: 'header', rowStart: 0, colStart: 0, rowSpan: 1, colSpan: 4, colorIdx: 1 },
      { id: 'a2', name: 'sidebar', rowStart: 1, colStart: 0, rowSpan: 3, colSpan: 1, colorIdx: 2 },
      { id: 'a3', name: 'kpi-a', rowStart: 1, colStart: 1, rowSpan: 1, colSpan: 1, colorIdx: 0 },
      { id: 'a4', name: 'kpi-b', rowStart: 1, colStart: 2, rowSpan: 1, colSpan: 1, colorIdx: 3 },
      { id: 'a5', name: 'main-chart', rowStart: 2, colStart: 1, rowSpan: 1, colSpan: 2, colorIdx: 5 },
      { id: 'a6', name: 'activity', rowStart: 1, colStart: 3, rowSpan: 2, colSpan: 1, colorIdx: 4 },
      { id: 'a7', name: 'footer', rowStart: 3, colStart: 1, rowSpan: 1, colSpan: 3, colorIdx: 6 },
    ],
  },
  {
    id: 'bento-showcase',
    label: 'Bento Grid',
    cols: ['1fr', '1fr', '1fr', '1fr'],
    rows: ['1fr', '1fr', '1fr'],
    colGap: 14,
    rowGap: 14,
    areas: [
      { id: 'b1', name: 'hero', rowStart: 0, colStart: 0, rowSpan: 2, colSpan: 2, colorIdx: 0 },
      { id: 'b2', name: 'metrics', rowStart: 0, colStart: 2, rowSpan: 1, colSpan: 2, colorIdx: 1 },
      { id: 'b3', name: 'spotlight', rowStart: 1, colStart: 2, rowSpan: 2, colSpan: 1, colorIdx: 2 },
      { id: 'b4', name: 'status', rowStart: 1, colStart: 3, rowSpan: 1, colSpan: 1, colorIdx: 3 },
      { id: 'b5', name: 'cta-bar', rowStart: 2, colStart: 0, rowSpan: 1, colSpan: 2, colorIdx: 4 },
      { id: 'b6', name: 'links', rowStart: 2, colStart: 3, rowSpan: 1, colSpan: 1, colorIdx: 5 },
    ],
  },
  {
    id: 'holy-grail',
    label: 'Holy Grail Docs',
    cols: ['200px', '1fr', '220px'],
    rows: ['60px', '1fr', '56px'],
    colGap: 12,
    rowGap: 12,
    areas: [
      { id: 'h1', name: 'navbar', rowStart: 0, colStart: 0, rowSpan: 1, colSpan: 3, colorIdx: 1 },
      { id: 'h2', name: 'nav-tree', rowStart: 1, colStart: 0, rowSpan: 1, colSpan: 1, colorIdx: 2 },
      { id: 'h3', name: 'article', rowStart: 1, colStart: 1, rowSpan: 1, colSpan: 1, colorIdx: 0 },
      { id: 'h4', name: 'on-this-page', rowStart: 1, colStart: 2, rowSpan: 1, colSpan: 1, colorIdx: 3 },
      { id: 'h5', name: 'footer', rowStart: 2, colStart: 0, rowSpan: 1, colSpan: 3, colorIdx: 5 },
    ],
  },
  {
    id: 'editorial-magazine',
    label: 'Editorial Split',
    cols: ['1fr', '1fr', '1fr'],
    rows: ['80px', '1.4fr', '1fr'],
    colGap: 16,
    rowGap: 16,
    areas: [
      { id: 'e1', name: 'masthead', rowStart: 0, colStart: 0, rowSpan: 1, colSpan: 3, colorIdx: 6 },
      { id: 'e2', name: 'lead-story', rowStart: 1, colStart: 0, rowSpan: 1, colSpan: 2, colorIdx: 0 },
      { id: 'e3', name: 'briefs', rowStart: 1, colStart: 2, rowSpan: 2, colSpan: 1, colorIdx: 3 },
      { id: 'e4', name: 'feature-a', rowStart: 2, colStart: 0, rowSpan: 1, colSpan: 1, colorIdx: 1 },
      { id: 'e5', name: 'feature-b', rowStart: 2, colStart: 1, rowSpan: 1, colSpan: 1, colorIdx: 5 },
    ],
  },
];

const TRACK_QUICK_VALUES = ['1fr', '2fr', 'auto', '180px', '240px', 'minmax(120px, 1fr)'];

function sanitizeAreaName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[^a-z]+/, '');
  return cleaned || 'area';
}

function areasOverlap(
  a: { rowStart: number; colStart: number; rowSpan: number; colSpan: number },
  b: { rowStart: number; colStart: number; rowSpan: number; colSpan: number }
): boolean {
  const aRowEnd = a.rowStart + a.rowSpan;
  const aColEnd = a.colStart + a.colSpan;
  const bRowEnd = b.rowStart + b.rowSpan;
  const bColEnd = b.colStart + b.colSpan;
  return a.rowStart < bRowEnd && aRowEnd > b.rowStart && a.colStart < bColEnd && aColEnd > b.colStart;
}

export const Day27Tool: React.FC = () => {
  const [cols, setCols] = useState<string[]>(PRESETS[0].cols);
  const [rows, setRows] = useState<string[]>(PRESETS[0].rows);
  const [colGap, setColGap] = useState<number>(PRESETS[0].colGap);
  const [rowGap, setRowGap] = useState<number>(PRESETS[0].rowGap);
  const [linkGap, setLinkGap] = useState<boolean>(true);
  const [areas, setAreas] = useState<GridArea[]>(PRESETS[0].areas);
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(PRESETS[0].areas[0].id);

  const [justifyItems, setJustifyItems] = useState<AlignValue>('stretch');
  const [alignItems, setAlignItems] = useState<AlignValue>('stretch');
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('design');
  const [viewport, setViewport] = useState<ViewportSize>('desktop');
  const [codeFormat, setCodeFormat] = useState<CodeFormat>('css');
  const [copied, setCopied] = useState<boolean>(false);

  // Drag-selection state for painting new grid areas
  const [dragStart, setDragStart] = useState<{ r: number; c: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ r: number; c: number } | null>(null);

  useEffect(() => {
    const handlePointerUp = () => {
      if (!dragStart || !dragCurrent) return;
      const minR = Math.min(dragStart.r, dragCurrent.r);
      const maxR = Math.max(dragStart.r, dragCurrent.r);
      const minC = Math.min(dragStart.c, dragCurrent.c);
      const maxC = Math.max(dragStart.c, dragCurrent.c);

      const candidate = {
        rowStart: minR,
        colStart: minC,
        rowSpan: maxR - minR + 1,
        colSpan: maxC - minC + 1,
      };

      const collides = areas.some((existing) => areasOverlap(candidate, existing));
      if (!collides) {
        const usedNames = new Set(areas.map((a) => a.name));
        let idx = areas.length + 1;
        while (usedNames.has(`area-${idx}`)) idx++;
        const newArea: GridArea = {
          id: `area-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: `area-${idx}`,
          ...candidate,
          colorIdx: (areas.length) % AREA_COLORS.length,
        };
        setAreas((prev) => [...prev, newArea]);
        setSelectedAreaId(newArea.id);
      }
      setDragStart(null);
      setDragCurrent(null);
    };

    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  }, [dragStart, dragCurrent, areas]);

  const dragBox = useMemo(() => {
    if (!dragStart || !dragCurrent) return null;
    const minR = Math.min(dragStart.r, dragCurrent.r);
    const maxR = Math.max(dragStart.r, dragCurrent.r);
    const minC = Math.min(dragStart.c, dragCurrent.c);
    const maxC = Math.max(dragStart.c, dragCurrent.c);
    const rect = {
      rowStart: minR,
      colStart: minC,
      rowSpan: maxR - minR + 1,
      colSpan: maxC - minC + 1,
    };
    const hasCollision = areas.some((a) => areasOverlap(rect, a));
    return { ...rect, hasCollision };
  }, [dragStart, dragCurrent, areas]);

  const selectedArea = useMemo(
    () => areas.find((a) => a.id === selectedAreaId) ?? null,
    [areas, selectedAreaId]
  );

  // Lookup map: "r,c" -> GridArea
  const cellToArea = useMemo(() => {
    const map = new Map<string, GridArea>();
    for (const area of areas) {
      for (let r = area.rowStart; r < area.rowStart + area.rowSpan; r++) {
        for (let c = area.colStart; c < area.colStart + area.colSpan; c++) {
          map.set(`${r},${c}`, area);
        }
      }
    }
    return map;
  }, [areas]);

  const applyPreset = (preset: GridPreset) => {
    setCols([...preset.cols]);
    setRows([...preset.rows]);
    setColGap(preset.colGap);
    setRowGap(preset.rowGap);
    setLinkGap(preset.colGap === preset.rowGap);
    setAreas(preset.areas.map((a) => ({ ...a })));
    setSelectedAreaId(preset.areas[0]?.id ?? null);
  };

  const handleColCountChange = (delta: number) => {
    const nextLen = Math.max(1, Math.min(8, cols.length + delta));
    if (nextLen === cols.length) return;
    if (delta > 0) {
      setCols((prev) => [...prev, '1fr']);
    } else {
      setCols((prev) => prev.slice(0, nextLen));
      setAreas((prev) =>
        prev
          .filter((a) => a.colStart < nextLen)
          .map((a) => ({
            ...a,
            colSpan: Math.min(a.colSpan, nextLen - a.colStart),
          }))
      );
    }
  };

  const handleRowCountChange = (delta: number) => {
    const nextLen = Math.max(1, Math.min(8, rows.length + delta));
    if (nextLen === rows.length) return;
    if (delta > 0) {
      setRows((prev) => [...prev, '1fr']);
    } else {
      setRows((prev) => prev.slice(0, nextLen));
      setAreas((prev) =>
        prev
          .filter((a) => a.rowStart < nextLen)
          .map((a) => ({
            ...a,
            rowSpan: Math.min(a.rowSpan, nextLen - a.rowStart),
          }))
      );
    }
  };

  const updateTrackSize = (axis: 'col' | 'row', index: number, value: string) => {
    if (axis === 'col') {
      setCols((prev) => prev.map((v, i) => (i === index ? value : v)));
    } else {
      setRows((prev) => prev.map((v, i) => (i === index ? value : v)));
    }
  };

  const updateSelectedArea = (patch: Partial<GridArea>) => {
    if (!selectedAreaId) return;
    setAreas((prev) =>
      prev.map((a) => {
        if (a.id !== selectedAreaId) return a;
        return { ...a, ...patch };
      })
    );
  };

  const deleteArea = (id: string) => {
    setAreas((prev) => prev.filter((a) => a.id !== id));
    if (selectedAreaId === id) {
      setSelectedAreaId(null);
    }
  };

  const clearAreas = () => {
    setAreas([]);
    setSelectedAreaId(null);
  };

  // Compute CSS grid-template-areas matrix string
  const templateAreasMatrix = useMemo(() => {
    const lines: string[] = [];
    for (let r = 0; r < rows.length; r++) {
      const tokens: string[] = [];
      for (let c = 0; c < cols.length; c++) {
        const area = cellToArea.get(`${r},${c}`);
        tokens.push(area ? sanitizeAreaName(area.name) : '.');
      }
      lines.push(`"${tokens.join(' ')}"`);
    }
    return lines;
  }, [rows.length, cols.length, cellToArea]);

  const generatedCssCode = useMemo(() => {
    const colDef = cols.join(' ');
    const rowDef = rows.join(' ');
    const gapRule =
      colGap === rowGap ? `gap: ${rowGap}px;` : `gap: ${rowGap}px ${colGap}px;`;

    const areaBlock =
      areas.length > 0
        ? `  grid-template-areas:\n    ${templateAreasMatrix.join('\n    ')};\n`
        : '';

    const alignLines = [
      justifyItems !== 'stretch' ? `  justify-items: ${justifyItems};` : '',
      alignItems !== 'stretch' ? `  align-items: ${alignItems};` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const containerCss = `.grid-layout {\n  display: grid;\n  grid-template-columns: ${colDef};\n  grid-template-rows: ${rowDef};\n  ${gapRule}\n${areaBlock}${alignLines ? alignLines + '\n' : ''}  min-height: 520px;\n}`;

    const itemCss = areas
      .map((a) => {
        const safe = sanitizeAreaName(a.name);
        return `.${safe} {\n  grid-area: ${safe};\n}`;
      })
      .join('\n\n');

    const htmlItems = areas
      .map((a) => {
        const safe = sanitizeAreaName(a.name);
        return `  <div class="${safe}">${safe}</div>`;
      })
      .join('\n');

    return `/* CSS */\n${containerCss}\n\n${itemCss ? itemCss + '\n\n' : ''}<!-- HTML -->\n<div class="grid-layout">\n${htmlItems || '  <!-- Drag cells on the canvas to add named areas -->'}\n</div>`;
  }, [cols, rows, colGap, rowGap, areas, templateAreasMatrix, justifyItems, alignItems]);

  const generatedTailwindCode = useMemo(() => {
    const colsTw = `grid-cols-[${cols.map((c) => c.replace(/\s+/g, '_')).join('_')}]`;
    const rowsTw = `grid-rows-[${rows.map((r) => r.replace(/\s+/g, '_')).join('_')}]`;
    const gapTw =
      colGap === rowGap
        ? `gap-[${rowGap}px]`
        : `gap-x-[${colGap}px] gap-y-[${rowGap}px]`;

    const justifyTw = justifyItems !== 'stretch' ? ` justify-items-${justifyItems}` : '';
    const alignTw = alignItems !== 'stretch' ? ` items-${alignItems}` : '';

    const children = areas
      .map((a) => {
        const safe = sanitizeAreaName(a.name);
        const colClass =
          a.colSpan > 1
            ? `col-start-${a.colStart + 1} col-span-${a.colSpan}`
            : `col-start-${a.colStart + 1}`;
        const rowClass =
          a.rowSpan > 1
            ? `row-start-${a.rowStart + 1} row-span-${a.rowSpan}`
            : `row-start-${a.rowStart + 1}`;
        return `  <div className="${colClass} ${rowClass} rounded-xl border border-slate-700 bg-slate-900 p-4">\n    ${safe}\n  </div>`;
      })
      .join('\n');

    return `<div className="grid ${colsTw} ${rowsTw} ${gapTw}${justifyTw}${alignTw} min-h-[520px]">\n${children || '  {/* Drag cells on the canvas to add grid items */}'}\n</div>`;
  }, [cols, rows, colGap, rowGap, areas, justifyItems, alignItems]);

  const activeCode = codeFormat === 'css' ? generatedCssCode : generatedTailwindCode;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(activeCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadHtml = () => {
    const styleItems = areas
      .map((a) => {
        const safe = sanitizeAreaName(a.name);
        const hex = AREA_COLORS[a.colorIdx % AREA_COLORS.length].hex;
        return `.${safe} { grid-area: ${safe}; background: ${hex}22; border: 1px solid ${hex}88; border-radius: 12px; padding: 16px; display: flex; align-items: center; justify-content: center; font-weight: 600; color: #f8fafc; }`;
      })
      .join('\n    ');

    const htmlItems = areas
      .map((a) => {
        const safe = sanitizeAreaName(a.name);
        return `    <div class="${safe}">${safe}</div>`;
      })
      .join('\n');

    const doc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CSS Grid Layout — DailyDevLab Day 27</title>
  <style>
    * { box-sizing: border-box; margin: 0; font-family: system-ui, -apple-system, sans-serif; }
    body { background: #020617; color: #e2e8f0; padding: 24px; }
    .grid-layout {
      display: grid;
      grid-template-columns: ${cols.join(' ')};
      grid-template-rows: ${rows.join(' ')};
      gap: ${rowGap}px ${colGap}px;
      ${areas.length > 0 ? `grid-template-areas:\n        ${templateAreasMatrix.join('\n        ')};` : ''}
      justify-items: ${justifyItems};
      align-items: ${alignItems};
      min-height: calc(100vh - 48px);
    }
    ${styleItems}
  </style>
</head>
<body>
  <div class="grid-layout">
${htmlItems}
  </div>
</body>
</html>`;

    const blob = new Blob([doc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grid-layout-day27.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const occupiedCellsCount = cellToArea.size;
  const totalCellsCount = cols.length * rows.length;
  const coveragePct = totalCellsCount > 0 ? Math.round((occupiedCellsCount / totalCellsCount) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Presets & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> Presets:
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            <button
              onClick={() => setCanvasMode('design')}
              className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                canvasMode === 'design'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" /> Design Grid
            </button>
            <button
              onClick={() => setCanvasMode('preview')}
              className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                canvasMode === 'preview'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> Live Preview
            </button>
          </div>
          <button
            onClick={clearAreas}
            title="Clear all named areas"
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-950 hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/40 transition-colors flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      {/* Main Split: Left Canvas + Right Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Interactive Grid Designer / Live Preview (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold text-slate-200">
                {canvasMode === 'design'
                  ? 'Interactive Grid Matrix — Click & drag empty cells to paint an area'
                  : 'Live CSS Grid Layout Preview'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <span>
                {cols.length}×{rows.length} tracks
              </span>
              <span className="text-slate-700">•</span>
              <span className="text-emerald-400">{areas.length} areas</span>
              <span className="text-slate-700">•</span>
              <span>{coveragePct}% filled</span>
            </div>
          </div>

          {canvasMode === 'design' ? (
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[540px] space-y-2">
                {/* Column Track Editors */}
                <div
                  className="grid items-center gap-2 pl-[109px] pr-[13px]"
                  style={{
                    gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))`,
                    columnGap: `${Math.min(colGap, 16)}px`,
                  }}
                >
                  {cols.map((val, idx) => (
                    <div key={`col-hdr-${idx}`} className="flex flex-col gap-1">
                      <span className="text-[10px] font-mono text-slate-500 text-center">
                        col {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => updateTrackSize('col', idx, e.target.value)}
                        aria-label={`Column ${idx + 1} track size`}
                        className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-md px-2 py-1 text-[11px] font-mono text-center text-emerald-300 outline-none"
                      />
                    </div>
                  ))}
                </div>

                {/* Row Track Editors + Interactive Matrix */}
                <div className="flex gap-2">
                  {/* Left Row Track Column */}
                  <div
                    className="w-22 shrink-0 grid gap-2"
                    style={{
                      gridTemplateRows: `repeat(${rows.length}, minmax(64px, 1fr))`,
                      rowGap: `${Math.min(rowGap, 16)}px`,
                    }}
                  >
                    {rows.map((val, idx) => (
                      <div
                        key={`row-hdr-${idx}`}
                        className="flex flex-col justify-center gap-1"
                      >
                        <span className="text-[10px] font-mono text-slate-500">
                          row {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateTrackSize('row', idx, e.target.value)}
                          aria-label={`Row ${idx + 1} track size`}
                          className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-md px-1.5 py-1 text-[11px] font-mono text-cyan-300 outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Matrix Grid Canvas */}
                  <div
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-3 select-none relative"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${rows.length}, minmax(64px, 1fr))`,
                      columnGap: `${Math.min(colGap, 16)}px`,
                      rowGap: `${Math.min(rowGap, 16)}px`,
                    }}
                  >
                    {/* Base empty cell grid slots */}
                    {rows.map((_, r) =>
                      cols.map((__, c) => {
                        const existing = cellToArea.get(`${r},${c}`);
                        const inDrag =
                          dragBox &&
                          r >= dragBox.rowStart &&
                          r < dragBox.rowStart + dragBox.rowSpan &&
                          c >= dragBox.colStart &&
                          c < dragBox.colStart + dragBox.colSpan;

                        return (
                          <div
                            key={`cell-${r}-${c}`}
                            style={{ gridRow: r + 1, gridColumn: c + 1 }}
                            onPointerDown={(e) => {
                              if (existing) {
                                setSelectedAreaId(existing.id);
                                return;
                              }
                              e.preventDefault();
                              setDragStart({ r, c });
                              setDragCurrent({ r, c });
                            }}
                            onPointerEnter={() => {
                              if (dragStart) {
                                setDragCurrent({ r, c });
                              }
                            }}
                            className={`rounded-lg border border-dashed transition-colors flex items-center justify-center text-[10px] font-mono cursor-crosshair ${
                              inDrag
                                ? dragBox.hasCollision
                                  ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                                  : 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                : 'border-slate-800/90 hover:border-slate-600 text-slate-600 hover:text-slate-400 bg-slate-900/40'
                            }`}
                          >
                            {!existing && `${r + 1},${c + 1}`}
                          </div>
                        );
                      })
                    )}

                    {/* Named Area Overlays */}
                    {areas.map((area) => {
                      const theme = AREA_COLORS[area.colorIdx % AREA_COLORS.length];
                      const isSelected = area.id === selectedAreaId;
                      return (
                        <div
                          key={area.id}
                          onClick={() => setSelectedAreaId(area.id)}
                          style={{
                            gridRow: `${area.rowStart + 1} / span ${area.rowSpan}`,
                            gridColumn: `${area.colStart + 1} / span ${area.colSpan}`,
                          }}
                          className={`group relative rounded-lg border-2 p-2.5 flex flex-col justify-between cursor-pointer transition-all z-10 ${
                            theme.bg
                          } ${theme.border} ${
                            isSelected
                              ? 'ring-2 ring-white/70 shadow-lg'
                              : 'hover:brightness-110'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span
                              className={`text-xs font-mono font-bold truncate ${theme.text}`}
                            >
                              .{sanitizeAreaName(area.name)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteArea(area.id);
                              }}
                              title={`Remove ${area.name}`}
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded bg-slate-950/70 text-slate-300 hover:text-rose-400 transition-opacity"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-300/80 mt-1">
                            <span>
                              {area.colSpan}×{area.rowSpan}
                            </span>
                            <span className="hidden sm:inline opacity-75">
                              c{area.colStart + 1}–{area.colStart + area.colSpan} · r
                              {area.rowStart + 1}–{area.rowStart + area.rowSpan}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {dragBox?.hasCollision && (
                  <div className="flex items-center gap-1.5 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Selection overlaps an existing named area. CSS grid-template-areas cannot overlap.
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Live Layout Preview Mode */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                <span className="text-[11px] text-slate-400">
                  Viewport Simulation
                </span>
                <div className="inline-flex gap-1">
                  {(
                    [
                      { id: 'desktop', label: 'Desktop', icon: Monitor },
                      { id: 'tablet', label: 'Tablet (768px)', icon: Tablet },
                      { id: 'mobile', label: 'Mobile Stack', icon: Smartphone },
                    ] as const
                  ).map((v) => {
                    const Icon = v.icon;
                    return (
                      <button
                        key={v.id}
                        onClick={() => setViewport(v.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-colors ${
                          viewport === v.id
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-3 h-3" /> {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex justify-center overflow-x-auto">
                <div
                  className="w-full transition-all duration-300 bg-slate-900/60 border border-slate-800 rounded-lg p-3"
                  style={{
                    maxWidth:
                      viewport === 'desktop'
                        ? '100%'
                        : viewport === 'tablet'
                        ? '640px'
                        : '360px',
                    display: 'grid',
                    gridTemplateColumns:
                      viewport === 'mobile' ? '1fr' : cols.join(' '),
                    gridTemplateRows:
                      viewport === 'mobile' ? 'auto' : rows.join(' '),
                    columnGap: `${colGap}px`,
                    rowGap: `${rowGap}px`,
                    justifyItems: viewport === 'mobile' ? 'stretch' : justifyItems,
                    alignItems: viewport === 'mobile' ? 'stretch' : alignItems,
                    minHeight: '420px',
                  }}
                >
                  {areas.length === 0 ? (
                    <div className="col-span-full flex flex-col items-center justify-center text-slate-500 text-xs py-16">
                      No areas defined yet. Switch to Design Grid and drag across cells.
                    </div>
                  ) : (
                    areas.map((area) => {
                      const theme = AREA_COLORS[area.colorIdx % AREA_COLORS.length];
                      const safe = sanitizeAreaName(area.name);
                      return (
                        <div
                          key={`prev-${area.id}`}
                          style={
                            viewport === 'mobile'
                              ? undefined
                              : {
                                  gridRow: `${area.rowStart + 1} / span ${area.rowSpan}`,
                                  gridColumn: `${area.colStart + 1} / span ${area.colSpan}`,
                                }
                          }
                          className={`rounded-lg border p-3 flex flex-col justify-between min-h-[56px] ${theme.bg} ${theme.border}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${theme.badge}`}
                            >
                              {safe}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {area.colSpan}×{area.rowSpan}
                            </span>
                          </div>
                          {/* Subtle wireframe skeleton bars */}
                          <div className="space-y-1.5 mt-3 opacity-50">
                            <div className="h-2 w-3/4 rounded bg-slate-200/20" />
                            {area.rowSpan > 1 && (
                              <div className="h-2 w-1/2 rounded bg-slate-200/15" />
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Track Controls, Gap/Alignment & Area Inspector (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Grid Dimensions & Gaps */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400" /> Tracks & Spacing
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {/* Columns Stepper */}
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Columns
                  </div>
                  <div className="text-sm font-mono font-bold text-slate-100">
                    {cols.length}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleColCountChange(-1)}
                    disabled={cols.length <= 1}
                    aria-label="Remove column"
                    className="p-1 rounded bg-slate-900 border border-slate-800 hover:border-slate-600 disabled:opacity-40 text-slate-300"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleColCountChange(1)}
                    disabled={cols.length >= 8}
                    aria-label="Add column"
                    className="p-1 rounded bg-slate-900 border border-slate-800 hover:border-slate-600 disabled:opacity-40 text-slate-300"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Rows Stepper */}
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Rows
                  </div>
                  <div className="text-sm font-mono font-bold text-slate-100">
                    {rows.length}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleRowCountChange(-1)}
                    disabled={rows.length <= 1}
                    aria-label="Remove row"
                    className="p-1 rounded bg-slate-900 border border-slate-800 hover:border-slate-600 disabled:opacity-40 text-slate-300"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleRowCountChange(1)}
                    disabled={rows.length >= 8}
                    aria-label="Add row"
                    className="p-1 rounded bg-slate-900 border border-slate-800 hover:border-slate-600 disabled:opacity-40 text-slate-300"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Gap Sliders */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">
                  Grid Gap ({colGap}px / {rowGap}px)
                </span>
                <button
                  onClick={() => {
                    const next = !linkGap;
                    setLinkGap(next);
                    if (next) setRowGap(colGap);
                  }}
                  className="text-[11px] flex items-center gap-1 text-slate-400 hover:text-emerald-400 transition-colors"
                >
                  {linkGap ? (
                    <>
                      <Link2 className="w-3 h-3 text-emerald-400" /> Linked
                    </>
                  ) : (
                    <>
                      <Unlink2 className="w-3 h-3" /> Split
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-500 w-12">
                    Col Gap
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={2}
                    value={colGap}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setColGap(val);
                      if (linkGap) setRowGap(val);
                    }}
                    className="flex-1 accent-emerald-500"
                  />
                  <span className="text-[11px] font-mono text-slate-300 w-10 text-right">
                    {colGap}px
                  </span>
                </div>

                {!linkGap && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-slate-500 w-12">
                      Row Gap
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={2}
                      value={rowGap}
                      onChange={(e) => setRowGap(Number(e.target.value))}
                      className="flex-1 accent-cyan-500"
                    />
                    <span className="text-[11px] font-mono text-slate-300 w-10 text-right">
                      {rowGap}px
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Alignment Controls */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10px] uppercase text-slate-500 font-semibold mb-1">
                  justify-items
                </label>
                <select
                  value={justifyItems}
                  onChange={(e) => setJustifyItems(e.target.value as AlignValue)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs font-mono text-slate-200 outline-none focus:border-emerald-500"
                >
                  <option value="stretch">stretch</option>
                  <option value="start">start</option>
                  <option value="center">center</option>
                  <option value="end">end</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-slate-500 font-semibold mb-1">
                  align-items
                </label>
                <select
                  value={alignItems}
                  onChange={(e) => setAlignItems(e.target.value as AlignValue)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs font-mono text-slate-200 outline-none focus:border-cyan-500"
                >
                  <option value="stretch">stretch</option>
                  <option value="start">start</option>
                  <option value="center">center</option>
                  <option value="end">end</option>
                </select>
              </div>
            </div>

            {/* Quick Track Unit Tokens */}
            <div className="pt-1">
              <div className="text-[10px] uppercase text-slate-500 font-semibold mb-1.5">
                Quick Column Presets (apply to last col)
              </div>
              <div className="flex flex-wrap gap-1">
                {TRACK_QUICK_VALUES.map((unit) => (
                  <button
                    key={unit}
                    onClick={() => updateTrackSize('col', cols.length - 1, unit)}
                    className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] font-mono text-slate-400 hover:text-emerald-300 transition-colors"
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Selected Area Inspector */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Area Inspector
              </h3>
              {selectedArea && (
                <button
                  onClick={() => deleteArea(selectedArea.id)}
                  className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              )}
            </div>

            {selectedArea ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] uppercase text-slate-500 font-semibold mb-1">
                    CSS Grid Area Name
                  </label>
                  <input
                    type="text"
                    value={selectedArea.name}
                    onChange={(e) => updateSelectedArea({ name: e.target.value })}
                    placeholder="e.g. header, sidebar, hero"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-100 outline-none"
                  />
                  <p className="text-[10px] font-mono text-slate-500 mt-1">
                    Sanitized selector: .{sanitizeAreaName(selectedArea.name)}
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] uppercase text-slate-500 font-semibold mb-1.5">
                    Color Swatch
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {AREA_COLORS.map((c, idx) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => updateSelectedArea({ colorIdx: idx })}
                        title={c.name}
                        style={{ backgroundColor: c.hex }}
                        className={`w-6 h-6 rounded-full transition-transform ${
                          selectedArea.colorIdx === idx
                            ? 'ring-2 ring-white scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-[11px] font-mono text-slate-400 grid grid-cols-2 gap-1">
                  <span>
                    grid-column: {selectedArea.colStart + 1} / span {selectedArea.colSpan}
                  </span>
                  <span>
                    grid-row: {selectedArea.rowStart + 1} / span {selectedArea.rowSpan}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Click any named region on the canvas to rename or customize it, or drag across empty cells to paint a new region.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Code Export Panel */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900/70 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-emerald-400" />
            <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              <button
                onClick={() => setCodeFormat('css')}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  codeFormat === 'css'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                CSS + HTML
              </button>
              <button
                onClick={() => setCodeFormat('tailwind')}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  codeFormat === 'tailwind'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Tailwind CSS
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyCode}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy Code
                </>
              )}
            </button>
            <button
              onClick={handleDownloadHtml}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export .html
            </button>
          </div>
        </div>

        <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed max-h-80">
          {activeCode}
        </pre>
      </div>
    </div>
  );
};
