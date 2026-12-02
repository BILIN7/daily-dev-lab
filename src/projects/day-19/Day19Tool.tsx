import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Sparkles,
  Shuffle,
  Activity,
} from 'lucide-react';

const ROWS = 20;
const COLS = 32;

const NEIGHBOR_OFFSETS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const createEmptyGrid = (): boolean[][] =>
  Array.from({ length: ROWS }, () => Array(COLS).fill(false));

const PRESET_PATTERNS: Record<string, { label: string; coords: [number, number][] }> = {
  glider: {
    label: 'Glider',
    coords: [
      [2, 3], [3, 4], [4, 2], [4, 3], [4, 4],
    ],
  },
  pulsar: {
    label: 'Pulsar',
    coords: [
      [3, 12], [3, 13], [3, 14], [3, 18], [3, 19], [3, 20],
      [5, 10], [5, 15], [5, 17], [5, 22],
      [6, 10], [6, 15], [6, 17], [6, 22],
      [7, 10], [7, 15], [7, 17], [7, 22],
      [8, 12], [8, 13], [8, 14], [8, 18], [8, 19], [8, 20],
      [10, 12], [10, 13], [10, 14], [10, 18], [10, 19], [10, 20],
      [11, 10], [11, 15], [11, 17], [11, 22],
      [12, 10], [12, 15], [12, 17], [12, 22],
      [13, 10], [13, 15], [13, 17], [13, 22],
      [15, 12], [15, 13], [15, 14], [15, 18], [15, 19], [15, 20],
    ],
  },
  lwss: {
    label: 'Spaceship (LWSS)',
    coords: [
      [8, 4], [8, 7],
      [9, 8],
      [10, 4], [10, 8],
      [11, 5], [11, 6], [11, 7], [11, 8],
    ],
  },
  beacon: {
    label: 'Beacon + Toad',
    coords: [
      [5, 6], [5, 7], [6, 6], [7, 9], [8, 8], [8, 9],
      [12, 18], [12, 19], [12, 20], [13, 17], [13, 18], [13, 19],
    ],
  },
};

function computeNextGeneration(current: boolean[][]): boolean[][] {
  return current.map((row, r) =>
    row.map((alive, c) => {
      let neighbors = 0;
      for (const [dr, dc] of NEIGHBOR_OFFSETS) {
        const nr = (r + dr + ROWS) % ROWS;
        const nc = (c + dc + COLS) % COLS;
        if (current[nr][nc]) neighbors++;
      }
      if (alive) {
        return neighbors === 2 || neighbors === 3;
      }
      return neighbors === 3;
    })
  );
}

export const Day19Tool: React.FC = () => {
  const [grid, setGrid] = useState<boolean[][]>(() => {
    const g = createEmptyGrid();
    for (const [r, c] of PRESET_PATTERNS.pulsar.coords) {
      if (r < ROWS && c < COLS) g[r][c] = true;
    }
    return g;
  });
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [generation, setGeneration] = useState<number>(0);
  const [speedMs, setSpeedMs] = useState<number>(140);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);

  const runningRef = useRef(isRunning);
  runningRef.current = isRunning;

  const stepGeneration = useCallback(() => {
    setGrid((prev) => computeNextGeneration(prev));
    setGeneration((g) => g + 1);
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(stepGeneration, speedMs);
    return () => clearInterval(id);
  }, [isRunning, speedMs, stepGeneration]);

  const toggleCell = (r: number, c: number) => {
    setGrid((prev) =>
      prev.map((row, rIdx) =>
        rIdx === r ? row.map((val, cIdx) => (cIdx === c ? !val : val)) : row
      )
    );
  };

  const loadPreset = (key: string) => {
    setIsRunning(false);
    setGeneration(0);
    const next = createEmptyGrid();
    for (const [r, c] of PRESET_PATTERNS[key].coords) {
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        next[r][c] = true;
      }
    }
    setGrid(next);
  };

  const randomizeGrid = () => {
    setIsRunning(false);
    setGeneration(0);
    setGrid(
      Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => Math.random() < 0.28)
      )
    );
  };

  const clearGrid = () => {
    setIsRunning(false);
    setGeneration(0);
    setGrid(createEmptyGrid());
  };

  const livingCells = grid.reduce(
    (sum, row) => sum + row.filter(Boolean).length,
    0
  );

  return (
    <div
      className="space-y-5 select-none"
      onMouseDown={() => setIsDrawing(true)}
      onMouseUp={() => setIsDrawing(false)}
      onMouseLeave={() => setIsDrawing(false)}
    >
      {/* Playback & Presets Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsRunning((r) => !r)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              isRunning
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause' : 'Start'}
          </button>

          <button
            onClick={stepGeneration}
            disabled={isRunning}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors disabled:opacity-40"
          >
            <StepForward className="w-3.5 h-3.5 text-cyan-400" /> Step
          </button>

          <button
            onClick={randomizeGrid}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-400" /> Random
          </button>

          <button
            onClick={clearGrid}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-rose-400 text-xs transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
        </div>

        {/* Speed Control */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Tick: <strong className="text-cyan-400 font-mono">{speedMs}ms</strong></span>
          <input
            type="range"
            min="40"
            max="400"
            step="20"
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="w-24 accent-cyan-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Presets & Live Counters */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Patterns:
          </span>
          {Object.entries(PRESET_PATTERNS).map(([key, p]) => (
            <button
              key={key}
              onClick={() => loadPreset(key)}
              className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 bg-slate-900/70 border border-slate-800 px-3 py-1.5 rounded-xl">
          <span className="text-slate-400">
            Generation: <strong className="font-mono text-emerald-400">{generation}</strong>
          </span>
          <span className="text-slate-400">
            Alive: <strong className="font-mono text-amber-400">{livingCells}</strong>
          </span>
        </div>
      </div>

      {/* Toroidal 2D Grid */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 sm:p-4 overflow-x-auto flex justify-center">
        <div
          className="grid gap-[1px] bg-slate-900 p-1.5 rounded-xl border border-slate-800"
          style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((alive, c) => (
              <div
                key={`${r}-${c}`}
                onMouseDown={() => toggleCell(r, c)}
                onMouseEnter={() => isDrawing && toggleCell(r, c)}
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[2px] cursor-pointer transition-colors duration-75 ${
                  alive
                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]'
                    : 'bg-slate-950 hover:bg-slate-800'
                }`}
              />
            ))
          )}
        </div>
      </div>

      {/* Rules Footer */}
      <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-3 text-xs text-slate-400 flex items-center gap-2">
        <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>
          <strong className="text-slate-200">B3/S23 Toroidal Rules:</strong> Live cells with 2 or 3 neighbors survive; dead cells with exactly 3 neighbors become alive. Click or drag to paint cells.
        </span>
      </div>
    </div>
  );
};
