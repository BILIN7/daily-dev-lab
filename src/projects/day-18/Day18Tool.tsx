import React, { useState, useMemo } from 'react';
import {
  Play,
  Pause,
  Copy,
  Check,
  Sparkles,
  Sliders,
  RotateCcw,
} from 'lucide-react';

type PresetKey = 'float' | 'bounce' | 'pulse' | 'spin' | 'morph' | 'shake';

interface AnimPreset {
  label: string;
  keyframesBody: string;
  defaultDuration: number;
  defaultEasing: string;
}

const ANIMATION_PRESETS: Record<PresetKey, AnimPreset> = {
  float: {
    label: 'Smooth Float',
    defaultDuration: 2.4,
    defaultEasing: 'ease-in-out',
    keyframesBody: `  0%, 100% {
    transform: translateY(0px) rotate(0deg);
  }
  50% {
    transform: translateY(-18px) rotate(2deg);
  }`,
  },
  bounce: {
    label: 'Spring Bounce',
    defaultDuration: 1.1,
    defaultEasing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    keyframesBody: `  0%, 100% {
    transform: translateY(0) scale(1);
  }
  45% {
    transform: translateY(-28px) scale(1.06, 0.94);
  }`,
  },
  pulse: {
    label: 'Neon Pulse',
    defaultDuration: 1.8,
    defaultEasing: 'ease-in-out',
    keyframesBody: `  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.55);
  }
  50% {
    transform: scale(1.08);
    box-shadow: 0 0 28px 10px rgba(16, 185, 129, 0.15);
  }`,
  },
  spin: {
    label: 'Orbital Spin',
    defaultDuration: 2.0,
    defaultEasing: 'linear',
    keyframesBody: `  0% {
    transform: rotate(0deg) scale(1);
  }
  50% {
    transform: rotate(180deg) scale(1.08);
  }
  100% {
    transform: rotate(360deg) scale(1);
  }`,
  },
  morph: {
    label: 'Organic Morph',
    defaultDuration: 3.2,
    defaultEasing: 'ease-in-out',
    keyframesBody: `  0%, 100% {
    border-radius: 24% 76% 65% 35% / 40% 35% 65% 60%;
    transform: rotate(0deg);
  }
  50% {
    border-radius: 68% 32% 30% 70% / 60% 70% 30% 40%;
    transform: rotate(12deg) scale(1.05);
  }`,
  },
  shake: {
    label: 'Alert Shake',
    defaultDuration: 0.7,
    defaultEasing: 'ease-in-out',
    keyframesBody: `  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-10px) rotate(-2deg); }
  40% { transform: translateX(10px) rotate(2deg); }
  60% { transform: translateX(-7px) rotate(-1deg); }
  80% { transform: translateX(7px) rotate(1deg); }`,
  },
};

const EASING_OPTIONS = [
  { label: 'ease-in-out', value: 'ease-in-out' },
  { label: 'ease', value: 'ease' },
  { label: 'linear', value: 'linear' },
  { label: 'spring (cubic-bezier)', value: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
];

export const Day18Tool: React.FC = () => {
  const [preset, setPreset] = useState<PresetKey>('float');
  const [duration, setDuration] = useState<number>(2.4);
  const [easing, setEasing] = useState<string>('ease-in-out');
  const [iterations, setIterations] = useState<string>('infinite');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [replayKey, setReplayKey] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const selectPreset = (key: PresetKey) => {
    setPreset(key);
    setDuration(ANIMATION_PRESETS[key].defaultDuration);
    setEasing(ANIMATION_PRESETS[key].defaultEasing);
    setIsPlaying(true);
    setReplayKey((k) => k + 1);
  };

  const animName = `ddl_${preset}`;

  const cssOutput = useMemo(() => {
    return `@keyframes ${animName} {\n${ANIMATION_PRESETS[preset].keyframesBody}\n}\n\n.animated-element {\n  animation: ${animName} ${duration}s ${easing} ${iterations};\n}`;
  }, [animName, preset, duration, easing, iterations]);

  const copyCss = () => {
    navigator.clipboard.writeText(cssOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Dynamic Style Tag for Live Keyframes */}
      <style>{`@keyframes ${animName} {\n${ANIMATION_PRESETS[preset].keyframesBody}\n}`}</style>

      {/* Preset Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Presets:
          </span>
          {(Object.keys(ANIMATION_PRESETS) as PresetKey[]).map((key) => (
            <button
              key={key}
              onClick={() => selectPreset(key)}
              className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-all ${
                preset === key
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {ANIMATION_PRESETS[key].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              isPlaying
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-emerald-500 text-slate-950'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            onClick={() => setReplayKey((k) => k + 1)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Restart Animation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split: Preview Stage + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Stage */}
        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-2xl min-h-[260px] flex flex-col items-center justify-center relative overflow-hidden p-6">
          <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:18px_18px] opacity-40 pointer-events-none" />
          <div
            key={replayKey}
            style={{
              animationName: animName,
              animationDuration: `${duration}s`,
              animationTimingFunction: easing,
              animationIterationCount: iterations,
              animationPlayState: isPlaying ? 'running' : 'paused',
            }}
            className="relative z-10 w-28 h-28 rounded-2xl bg-gradient-to-tr from-emerald-500 via-cyan-500 to-indigo-500 flex items-center justify-center shadow-2xl border border-white/20"
          >
            <span className="font-mono text-xs font-extrabold text-slate-950 bg-white/80 px-2.5 py-1 rounded-md shadow-sm">
              {preset.toUpperCase()}
            </span>
          </div>
          <span className="relative z-10 mt-6 text-[11px] font-mono text-slate-500">
            {duration}s · {easing} · {iterations}
          </span>
        </div>

        {/* Sliders & Timing Controls */}
        <div className="lg:col-span-5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-emerald-400" /> Timing Controls
          </h4>

          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Duration</span>
              <span className="font-mono text-emerald-400">{duration}s</span>
            </div>
            <input
              type="range"
              min="0.4"
              max="5"
              step="0.1"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl space-y-2">
            <label className="text-xs text-slate-300 block">Timing Function</label>
            <select
              value={easing}
              onChange={(e) => setEasing(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300 outline-none focus:border-cyan-500"
            >
              {EASING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-xl space-y-2">
            <label className="text-xs text-slate-300 block">Iteration Count</label>
            <div className="grid grid-cols-4 gap-1.5">
              {['infinite', '1', '2', '3'].map((iter) => (
                <button
                  key={iter}
                  onClick={() => {
                    setIterations(iter);
                    setReplayKey((k) => k + 1);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-mono transition-colors border ${
                    iterations === iter
                      ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {iter}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Exportable CSS Output */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950/70 border-b border-slate-800">
          <span className="text-xs font-mono text-slate-300">Generated @keyframes CSS</span>
          <button
            onClick={copyCss}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied CSS!' : 'Copy CSS'}
          </button>
        </div>
        <pre className="p-4 font-mono text-xs text-emerald-300/90 overflow-x-auto leading-relaxed">
          {cssOutput}
        </pre>
      </div>
    </div>
  );
};
