import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Waves,
  Play,
  Pause,
  Shuffle,
  Copy,
  Check,
  Download,
  FlipVertical,
  Eye,
  EyeOff,
  Sliders,
  Layers,
  Code2,
  Palette,
  Sparkles,
} from 'lucide-react';

type WaveStyle = 'smooth' | 'organic' | 'peaks' | 'steps';
type ExportTab = 'svg' | 'react' | 'css';
type PreviewTheme = 'dark' | 'light';

interface Point {
  x: number;
  y: number;
}

interface ColorPreset {
  id: string;
  name: string;
  start: string;
  end: string;
}

const VIEWBOX_WIDTH = 1440;
const VIEWBOX_HEIGHT = 320;

const COLOR_PRESETS: ColorPreset[] = [
  { id: 'emerald', name: 'Emerald', start: '#10b981', end: '#06b6d4' },
  { id: 'indigo', name: 'Indigo', start: '#6366f1', end: '#a855f7' },
  { id: 'sunset', name: 'Sunset', start: '#f43f5e', end: '#f59e0b' },
  { id: 'ocean', name: 'Ocean', start: '#0ea5e9', end: '#2563eb' },
  { id: 'monochrome', name: 'Slate', start: '#64748b', end: '#0f172a' },
];

/** Deterministic PRNG (Mulberry32) so seeds cleanly reproduce waves */
function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate wave control points with fixed count for clean SVG path morphing */
function generateWavePoints(
  segments: number,
  amplitude: number,
  phaseDeg: number,
  style: WaveStyle,
  seed: number,
  layerIndex: number,
  flipVertical: boolean
): Point[] {
  const rng = createRng(seed + layerIndex * 7919);
  const points: Point[] = [];
  const baseY = flipVertical ? 140 - layerIndex * 18 : 180 + layerIndex * 18;
  const phaseRad = ((phaseDeg + layerIndex * 52) * Math.PI) / 180;
  const freq = 1 + (layerIndex % 2) * 0.35;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = Math.round(t * VIEWBOX_WIDTH);
    let offset = 0;

    if (style === 'smooth') {
      offset = Math.sin(t * Math.PI * 2 * freq + phaseRad) * amplitude;
    } else if (style === 'organic') {
      const harmonic =
        Math.sin(t * Math.PI * 2 * freq + phaseRad) * 0.65 +
        Math.cos(t * Math.PI * 3.5 + phaseRad * 0.7) * 0.35;
      const jitter = (rng() - 0.5) * amplitude * 0.85;
      offset = harmonic * amplitude * 0.7 + jitter;
    } else if (style === 'peaks') {
      const sign = i % 2 === 0 ? -1 : 1;
      const randScale = 0.55 + rng() * 0.55;
      offset = sign * amplitude * randScale;
    } else {
      // stepped geometric wave
      const bucket = Math.floor(t * segments);
      offset = ((bucket % 2 === 0 ? -1 : 1) * 0.65 + (rng() - 0.5) * 0.5) * amplitude;
    }

    const clampedY = Math.max(24, Math.min(VIEWBOX_HEIGHT - 24, Math.round(baseY + offset)));
    points.push({ x, y: clampedY });
  }

  return points;
}

/**
 * Converts a sequence of 2D points into a smooth SVG path using Catmull-Rom
 * spline to cubic Bezier conversion, or sharp/stepped segments depending on style.
 */
function pointsToSvgPath(points: Point[], style: WaveStyle, flipVertical: boolean): string {
  if (points.length < 2) return '';

  const edgeY = flipVertical ? 0 : VIEWBOX_HEIGHT;
  let d = `M ${points[0].x} ${points[0].y}`;

  if (style === 'peaks') {
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x} ${points[i].y}`;
    }
  } else if (style === 'steps') {
    for (let i = 1; i < points.length; i++) {
      const midX = Math.round((points[i - 1].x + points[i].x) / 2);
      d += ` L ${midX} ${points[i - 1].y} L ${midX} ${points[i].y} L ${points[i].x} ${points[i].y}`;
    }
  } else {
    // Catmull-Rom to Cubic Bezier (tension = 0.5 -> divisor 6)
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];

      const cp1x = Math.round((p1.x + (p2.x - p0.x) / 6) * 10) / 10;
      const cp1y = Math.round((p1.y + (p2.y - p0.y) / 6) * 10) / 10;
      const cp2x = Math.round((p2.x - (p3.x - p1.x) / 6) * 10) / 10;
      const cp2y = Math.round((p2.y - (p3.y - p1.y) / 6) * 10) / 10;

      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
  }

  d += ` L ${VIEWBOX_WIDTH} ${edgeY} L 0 ${edgeY} Z`;
  return d;
}

function interpolatePoints(a: Point[], b: Point[], t: number): Point[] {
  const len = Math.min(a.length, b.length);
  const result: Point[] = [];
  for (let i = 0; i < len; i++) {
    result.push({
      x: Math.round((a[i].x + (b[i].x - a[i].x) * t) * 10) / 10,
      y: Math.round((a[i].y + (b[i].y - a[i].y) * t) * 10) / 10,
    });
  }
  return result;
}

export const Day23Tool: React.FC = () => {
  const [waveStyle, setWaveStyle] = useState<WaveStyle>('smooth');
  const [segments, setSegments] = useState<number>(6);
  const [amplitude, setAmplitude] = useState<number>(72);
  const [phaseDeg, setPhaseDeg] = useState<number>(25);
  const [layersCount, setLayersCount] = useState<number>(3);
  const [flipVertical, setFlipVertical] = useState<boolean>(false);
  const [seedA, setSeedA] = useState<number>(1042);
  const [seedB, setSeedB] = useState<number>(4821);

  const [colorPresetId, setColorPresetId] = useState<string>('emerald');
  const [customStart, setCustomStart] = useState<string>('#10b981');
  const [customEnd, setCustomEnd] = useState<string>('#06b6d4');
  const [useGradient, setUseGradient] = useState<boolean>(true);
  const [previewTheme, setPreviewTheme] = useState<PreviewTheme>('dark');
  const [showControlPoints, setShowControlPoints] = useState<boolean>(true);

  // Morphing state
  const [morphEnabled, setMorphEnabled] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [morphSpeed, setMorphSpeed] = useState<number>(3.2);
  const [morphProgress, setMorphProgress] = useState<number>(0);

  // Export state
  const [exportTab, setExportTab] = useState<ExportTab>('svg');
  const [copied, setCopied] = useState<boolean>(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!morphEnabled || !isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      startTimeRef.current = null;
      return;
    }

    const step = (timestamp: number) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }
      const elapsedSec = (timestamp - startTimeRef.current) / 1000;
      // Smooth sinusoidal ping-pong between 0 and 1
      const cycle = (Math.sin((elapsedSec / morphSpeed) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      setMorphProgress(cycle);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [morphEnabled, isPlaying, morphSpeed]);

  const handleSelectColorPreset = (preset: ColorPreset) => {
    setColorPresetId(preset.id);
    setCustomStart(preset.start);
    setCustomEnd(preset.end);
  };

  const handleMutate = () => {
    setSeedA(Math.floor(Math.random() * 90000) + 1000);
    setSeedB(Math.floor(Math.random() * 90000) + 1000);
  };

  const handleRandomizeTarget = () => {
    setSeedB(Math.floor(Math.random() * 90000) + 1000);
  };

  // Compute all layer points for Shape A & Shape B
  const layerData = useMemo(() => {
    return Array.from({ length: layersCount }, (_, idx) => {
      const pointsA = generateWavePoints(
        segments,
        amplitude,
        phaseDeg,
        waveStyle,
        seedA,
        idx,
        flipVertical
      );
      const pointsB = generateWavePoints(
        segments,
        amplitude,
        phaseDeg + 115,
        waveStyle,
        seedB,
        idx,
        flipVertical
      );
      const activePoints = morphEnabled
        ? interpolatePoints(pointsA, pointsB, morphProgress)
        : pointsA;

      const opacity =
        layersCount === 1
          ? 1
          : idx === layersCount - 1
            ? 1
            : Number((0.28 + (idx / (layersCount - 1)) * 0.42).toFixed(2));

      return {
        idx,
        pointsA,
        pointsB,
        activePoints,
        pathA: pointsToSvgPath(pointsA, waveStyle, flipVertical),
        pathB: pointsToSvgPath(pointsB, waveStyle, flipVertical),
        activePath: pointsToSvgPath(activePoints, waveStyle, flipVertical),
        opacity,
      };
    });
  }, [
    layersCount,
    segments,
    amplitude,
    phaseDeg,
    waveStyle,
    seedA,
    seedB,
    flipVertical,
    morphEnabled,
    morphProgress,
  ]);

  const generatedSvgCode = useMemo(() => {
    const gradDef = useGradient
      ? `  <defs>\n    <linearGradient id="waveGradient" x1="0%" y1="0%" x2="100%" y2="0%">\n      <stop offset="0%" stop-color="${customStart}" />\n      <stop offset="100%" stop-color="${customEnd}" />\n    </linearGradient>\n  </defs>\n`
      : '';

    const fillAttr = useGradient ? 'url(#waveGradient)' : customStart;
    const paths = layerData
      .map((layer) => {
        if (morphEnabled) {
          return `  <path fill="${fillAttr}" fill-opacity="${layer.opacity}" d="${layer.pathA}">\n    <animate attributeName="d" dur="${morphSpeed.toFixed(1)}s" repeatCount="indefinite" values="${layer.pathA};${layer.pathB};${layer.pathA}" />\n  </path>`;
        }
        return `  <path fill="${fillAttr}" fill-opacity="${layer.opacity}" d="${layer.pathA}" />`;
      })
      .join('\n');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}" preserveAspectRatio="none">\n${gradDef}${paths}\n</svg>`;
  }, [layerData, useGradient, customStart, customEnd, morphEnabled, morphSpeed]);

  const generatedReactCode = useMemo(() => {
    const indentedSvg = generatedSvgCode
      .replace(/fill-opacity=/g, 'fillOpacity=')
      .replace(/stop-color=/g, 'stopColor=')
      .replace(/repeatCount=/g, 'repeatCount=')
      .replace(/attributeName=/g, 'attributeName=')
      .replace(/viewBox=/g, 'viewBox=')
      .split('\n')
      .map((line) => `      ${line}`)
      .join('\n');

    return `export const WaveDivider = () => (\n  <div className="w-full overflow-hidden leading-none">\n${indentedSvg.replace('<svg ', '<svg className="relative block w-full h-24 md:h-36" ')}\n  </div>\n);`;
  }, [generatedSvgCode]);

  const generatedCssCode = useMemo(() => {
    const singleStaticSvg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}' preserveAspectRatio='none'>${
      useGradient
        ? `<defs><linearGradient id='g' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0%' stop-color='${customStart}'/><stop offset='100%' stop-color='${customEnd}'/></linearGradient></defs>`
        : ''
    }${layerData
      .map(
        (l) =>
          `<path fill='${useGradient ? 'url(#g)' : customStart}' fill-opacity='${l.opacity}' d='${l.activePath}'/>`
      )
      .join('')}</svg>`;

    const encoded = encodeURIComponent(singleStaticSvg).replace(/'/g, '%27').replace(/"/g, '%22');
    return `.wave-divider {\n  width: 100%;\n  height: 140px;\n  background-repeat: no-repeat;\n  background-size: 100% 100%;\n  background-image: url("data:image/svg+xml,${encoded}");\n}`;
  }, [layerData, useGradient, customStart, customEnd]);

  const activeCode =
    exportTab === 'svg'
      ? generatedSvgCode
      : exportTab === 'react'
        ? generatedReactCode
        : generatedCssCode;

  const handleCopy = () => {
    navigator.clipboard.writeText(activeCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([generatedSvgCode], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wave-divider-${waveStyle}-day23.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const frontLayer = layerData[layerData.length - 1];
  const pathLengthEstimate = frontLayer?.activePath.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {(['smooth', 'organic', 'peaks', 'steps'] as WaveStyle[]).map((style) => (
            <button
              key={style}
              onClick={() => setWaveStyle(style)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all border ${
                waveStyle === style
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/50 shadow-sm'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {style === 'smooth'
                ? 'Smooth Sine'
                : style === 'organic'
                  ? 'Organic Spline'
                  : style === 'peaks'
                    ? 'Sharp Peaks'
                    : 'Stepped'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFlipVertical((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
              flipVertical
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Flip divider orientation (Top vs Bottom)"
          >
            <FlipVertical className="w-3.5 h-3.5" />
            {flipVertical ? 'Top Divider' : 'Bottom Divider'}
          </button>

          <button
            onClick={() => setShowControlPoints((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
              showControlPoints
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
            }`}
          >
            {showControlPoints ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Anchors
          </button>

          <button
            onClick={handleMutate}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Mutate Wave
          </button>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div
        className={`relative rounded-2xl border overflow-hidden transition-colors ${
          previewTheme === 'dark'
            ? 'bg-slate-950 border-slate-800'
            : 'bg-slate-100 border-slate-300'
        }`}
      >
        {/* Canvas Header Overlay */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800/40 bg-slate-900/40 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs">
            <Waves className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold text-slate-200">Live Section Divider Preview</span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-slate-800 text-[11px] font-mono text-slate-400">
              viewBox 1440×320 • {layersCount} {layersCount === 1 ? 'layer' : 'layers'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPreviewTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              Backdrop: {previewTheme === 'dark' ? 'Dark' : 'Light'}
            </button>
          </div>
        </div>

        {/* Mock Landing Page Section + SVG Wave */}
        <div className="relative min-h-[260px] flex flex-col justify-between">
          {!flipVertical && (
            <div className="px-6 pt-8 pb-4 text-center space-y-1.5 pointer-events-none z-10">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                <Sparkles className="w-3 h-3" /> Hero Section Transition
              </span>
              <h3
                className={`text-lg font-bold tracking-tight ${
                  previewTheme === 'dark' ? 'text-white' : 'text-slate-900'
                }`}
              >
                Fluid Vector Wave Architecture
              </h3>
              <p
                className={`text-xs max-w-md mx-auto ${
                  previewTheme === 'dark' ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                Catmull-Rom spline curves keep vertex counts identical for smooth path morphing.
              </p>
            </div>
          )}

          <div className="w-full relative">
            <svg
              viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
              preserveAspectRatio="none"
              className="block w-full h-44 sm:h-52"
            >
              <defs>
                <linearGradient id="previewWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={customStart} />
                  <stop offset="100%" stopColor={customEnd} />
                </linearGradient>
              </defs>

              {layerData.map((layer) => (
                <path
                  key={layer.idx}
                  d={layer.activePath}
                  fill={useGradient ? 'url(#previewWaveGrad)' : customStart}
                  fillOpacity={layer.opacity}
                />
              ))}

              {/* Optional Control Points & Polyline Guide */}
              {showControlPoints && frontLayer && (
                <g>
                  <polyline
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                    strokeOpacity="0.65"
                    points={frontLayer.activePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                  />
                  {frontLayer.activePoints.map((pt, idx) => (
                    <g key={idx}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={8}
                        fill="#0f172a"
                        stroke="#fbbf24"
                        strokeWidth="3"
                      />
                      <text
                        x={Math.min(VIEWBOX_WIDTH - 24, Math.max(12, pt.x))}
                        y={Math.max(20, pt.y - 14)}
                        textAnchor="middle"
                        fill="#fde68a"
                        fontSize="16"
                        fontFamily="monospace"
                      >
                        P{idx}
                      </text>
                    </g>
                  ))}
                </g>
              )}
            </svg>
          </div>

          {flipVertical && (
            <div className="px-6 pb-8 pt-4 text-center space-y-1.5 pointer-events-none z-10">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-400 border border-cyan-500/25">
                <Sparkles className="w-3 h-3" /> Inverted Top Divider
              </span>
              <h3
                className={`text-lg font-bold tracking-tight ${
                  previewTheme === 'dark' ? 'text-white' : 'text-slate-900'
                }`}
              >
                Lower Section Content Area
              </h3>
            </div>
          )}
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Geometry & Layers Panel */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-emerald-400" />
              Wave Geometry & Layers
            </h4>
            <span className="text-[11px] font-mono text-slate-400">
              {segments + 1} anchors • {pathLengthEstimate} chars
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Control Points</span>
                <span className="font-mono text-emerald-300">{segments + 1} pts</span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                value={segments}
                onChange={(e) => setSegments(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Amplitude</span>
                <span className="font-mono text-emerald-300">{amplitude} px</span>
              </div>
              <input
                type="range"
                min={10}
                max={130}
                value={amplitude}
                onChange={(e) => setAmplitude(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Phase Offset</span>
                <span className="font-mono text-emerald-300">{phaseDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={phaseDeg}
                onChange={(e) => setPhaseDeg(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-slate-400" /> Stacked Layers
                </span>
                <span className="font-mono text-emerald-300">{layersCount}</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                value={layersCount}
                onChange={(e) => setLayersCount(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>
          </div>

          {/* Color Palette & Gradient */}
          <div className="pt-2 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-cyan-400" /> Fill & Gradient
              </span>
              <button
                onClick={() => setUseGradient((g) => !g)}
                className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white"
              >
                {useGradient ? 'Linear Gradient' : 'Solid Color'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handleSelectColorPreset(preset)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition-all ${
                    colorPresetId === preset.id
                      ? 'border-emerald-500/60 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{
                      background: `linear-gradient(135deg, ${preset.start}, ${preset.end})`,
                    }}
                  />
                  {preset.name}
                </button>
              ))}

              <div className="flex items-center gap-1.5 ml-auto">
                <input
                  type="color"
                  value={customStart}
                  onChange={(e) => {
                    setColorPresetId('custom');
                    setCustomStart(e.target.value);
                  }}
                  className="w-7 h-7 rounded bg-transparent border border-slate-700 cursor-pointer"
                  title="Gradient Start Color"
                />
                {useGradient && (
                  <input
                    type="color"
                    value={customEnd}
                    onChange={(e) => {
                      setColorPresetId('custom');
                      setCustomEnd(e.target.value);
                    }}
                    className="w-7 h-7 rounded bg-transparent border border-slate-700 cursor-pointer"
                    title="Gradient End Color"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* SVG Path Morphing Engine Panel */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" />
              SVG Path Morphing Engine
            </h4>

            <label className="inline-flex items-center gap-2 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={morphEnabled}
                onChange={(e) => setMorphEnabled(e.target.checked)}
                className="rounded accent-emerald-500"
              />
              <span className="text-slate-300 font-medium">Enable Morph</span>
            </label>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Interpolates every Catmull-Rom vertex between <strong className="text-slate-200">Shape A</strong> and{' '}
            <strong className="text-slate-200">Shape B</strong> in real time and embeds native SMIL{' '}
            <code className="text-emerald-300 bg-slate-950 px-1 py-0.5 rounded">&lt;animate attributeName="d"&gt;</code>{' '}
            in exported SVG files.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsPlaying((p) => !p)}
              disabled={!morphEnabled}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 flex items-center gap-1.5 transition-colors"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause Morph' : 'Play Morph'}
            </button>

            <button
              onClick={handleRandomizeTarget}
              disabled={!morphEnabled}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-950 hover:bg-slate-800 disabled:opacity-40 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5 text-cyan-400" />
              New Target Shape B
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Morph Scrubber (A ↔ B)</span>
                <span className="font-mono text-amber-300">{Math.round(morphProgress * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                disabled={!morphEnabled}
                value={morphProgress}
                onChange={(e) => {
                  setIsPlaying(false);
                  setMorphProgress(Number(e.target.value));
                }}
                className="w-full accent-amber-400 disabled:opacity-40"
              />
            </label>

            <label className="space-y-1.5 block">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Cycle Duration</span>
                <span className="font-mono text-cyan-300">{morphSpeed.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={0.2}
                disabled={!morphEnabled}
                value={morphSpeed}
                onChange={(e) => setMorphSpeed(Number(e.target.value))}
                className="w-full accent-cyan-400 disabled:opacity-40"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Code Export Panel */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <Code2 className="w-4 h-4 text-emerald-400 mr-1" />
            {(['svg', 'react', 'css'] as ExportTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setExportTab(tab)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold uppercase transition-colors ${
                  exportTab === tab
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'svg' ? 'SVG' : tab === 'react' ? 'React JSX' : 'CSS Data URI'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadSvg}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              Download .svg
            </button>
            <button
              onClick={handleCopy}
              className="px-3 py-1 rounded-md text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
          </div>
        </div>

        <pre className="p-4 font-mono text-[11px] sm:text-xs text-emerald-300/90 overflow-x-auto max-h-64 leading-relaxed">
          {activeCode}
        </pre>
      </div>
    </div>
  );
};
