import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Square, Volume2, Music, Sparkles, Trash2 } from 'lucide-react';

type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';

interface NoteSpec {
  note: string;
  freq: number;
  isSharp: boolean;
  keyHint: string;
}

const NOTES: NoteSpec[] = [
  { note: 'C4', freq: 261.63, isSharp: false, keyHint: 'A' },
  { note: 'C#4', freq: 277.18, isSharp: true, keyHint: 'W' },
  { note: 'D4', freq: 293.66, isSharp: false, keyHint: 'S' },
  { note: 'D#4', freq: 311.13, isSharp: true, keyHint: 'E' },
  { note: 'E4', freq: 329.63, isSharp: false, keyHint: 'D' },
  { note: 'F4', freq: 349.23, isSharp: false, keyHint: 'F' },
  { note: 'F#4', freq: 369.99, isSharp: true, keyHint: 'T' },
  { note: 'G4', freq: 392.0, isSharp: false, keyHint: 'G' },
  { note: 'G#4', freq: 415.3, isSharp: true, keyHint: 'Y' },
  { note: 'A4', freq: 440.0, isSharp: false, keyHint: 'H' },
  { note: 'A#4', freq: 466.16, isSharp: true, keyHint: 'U' },
  { note: 'B4', freq: 493.88, isSharp: false, keyHint: 'J' },
  { note: 'C5', freq: 523.25, isSharp: false, keyHint: 'K' },
];

const MATRIX_NOTES = [
  { note: 'C5', freq: 523.25 },
  { note: 'A4', freq: 440.0 },
  { note: 'G4', freq: 392.0 },
  { note: 'E4', freq: 329.63 },
  { note: 'D4', freq: 293.66 },
  { note: 'C4', freq: 261.63 },
];

const STEPS = 8;

const createEmptyGrid = (): boolean[][] =>
  Array.from({ length: MATRIX_NOTES.length }, () => Array(STEPS).fill(false));

export const Day16Tool: React.FC = () => {
  const [waveform, setWaveform] = useState<Waveform>('triangle');
  const [volume, setVolume] = useState<number>(0.25);
  const [activeNote, setActiveNote] = useState<{ note: string; freq: number } | null>(null);
  const [grid, setGrid] = useState<boolean[][]>(() => {
    const g = createEmptyGrid();
    // Default pentatonic groove
    g[5][0] = true;
    g[3][1] = true;
    g[2][2] = true;
    g[1][3] = true;
    g[0][4] = true;
    g[2][5] = true;
    g[3][6] = true;
    g[4][7] = true;
    return g;
  });
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [bpm, setBpm] = useState<number>(120);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const getAudioCtx = (): AudioContext | null => {
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  const playTone = useCallback(
    (freq: number, noteLabel: string, duration = 0.35) => {
      const ctx = getAudioCtx();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = waveform;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + duration + 0.02);

      setActiveNote({ note: noteLabel, freq });
      setTimeout(() => {
        setActiveNote((curr) => (curr?.note === noteLabel ? null : curr));
      }, 220);
    },
    [waveform, volume]
  );

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const matched = NOTES.find((n) => n.keyHint === e.key.toUpperCase());
      if (matched) {
        playTone(matched.freq, matched.note);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playTone]);

  // Sequencer loop
  useEffect(() => {
    if (!isPlaying) {
      setCurrentStep(-1);
      return;
    }

    const stepMs = (60 / bpm / 2) * 1000; // Eighth-note steps
    let step = 0;

    const tick = () => {
      setCurrentStep(step);
      MATRIX_NOTES.forEach((rowNote, rIdx) => {
        if (grid[rIdx][step]) {
          playTone(rowNote.freq, rowNote.note, 0.25);
        }
      });
      step = (step + 1) % STEPS;
    };

    tick();
    const id = window.setInterval(tick, stepMs);
    return () => clearInterval(id);
  }, [isPlaying, bpm, grid, playTone]);

  const toggleCell = (r: number, c: number) => {
    setGrid((prev) =>
      prev.map((row, rIdx) =>
        rIdx === r ? row.map((val, cIdx) => (cIdx === c ? !val : val)) : row
      )
    );
  };

  const loadPresetMelody = () => {
    const next = createEmptyGrid();
    next[5][0] = true;
    next[3][2] = true;
    next[2][4] = true;
    next[0][6] = true;
    next[1][7] = true;
    next[4][3] = true;
    setGrid(next);
  };

  return (
    <div className="space-y-6">
      {/* Synth Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mr-1">
            <Music className="w-3.5 h-3.5 text-emerald-400" /> Wave:
          </span>
          {(['sine', 'triangle', 'sawtooth', 'square'] as Waveform[]).map((w) => (
            <button
              key={w}
              onClick={() => setWaveform(w)}
              className={`text-xs px-3 py-1.5 rounded-lg capitalize font-semibold transition-all ${
                waveform === w
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
            <input
              type="range"
              min="0.05"
              max="0.6"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-20 accent-cyan-500 cursor-pointer"
            />
          </div>
          <div className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300 min-w-[125px] text-center">
            {activeNote ? `${activeNote.note} · ${activeNote.freq.toFixed(1)} Hz` : 'Ready'}
          </div>
        </div>
      </div>

      {/* Piano Keyboard */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
        <div className="flex justify-between items-center text-[11px] text-slate-400">
          <span>Interactive Polyphonic Synth (Click or press keys A–K / W–U)</span>
          <span className="font-mono text-slate-500">C4 → C5</span>
        </div>
        <div className="grid grid-cols-7 sm:grid-cols-13 gap-1.5 pt-1">
          {NOTES.map((n) => {
            const isActive = activeNote?.note === n.note;
            return (
              <button
                key={n.note}
                onMouseDown={() => playTone(n.freq, n.note)}
                className={`h-24 rounded-xl border flex flex-col items-center justify-between py-2.5 transition-all select-none ${
                  isActive
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950 scale-95 shadow-lg shadow-emerald-500/30'
                    : n.isSharp
                    ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'bg-slate-800/80 border-slate-700 text-white hover:bg-slate-700'
                }`}
              >
                <span className="text-[10px] font-mono opacity-60">{n.keyHint}</span>
                <span className="text-xs font-bold font-mono">{n.note}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 8-Step Tone Matrix Sequencer */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying((p) => !p)}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                isPlaying
                  ? 'bg-rose-500 hover:bg-rose-600 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {isPlaying ? 'Stop Loop' : 'Play Matrix'}
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-400 ml-2">
              <span>BPM: <strong className="text-amber-400 font-mono">{bpm}</strong></span>
              <input
                type="range"
                min="80"
                max="180"
                step="5"
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-24 accent-amber-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadPresetMelody}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Preset Groove
            </button>
            <button
              onClick={() => setGrid(createEmptyGrid())}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-400 hover:text-rose-400 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        </div>

        {/* Matrix Grid */}
        <div className="space-y-1.5 overflow-x-auto">
          {MATRIX_NOTES.map((rowNote, rIdx) => (
            <div key={rowNote.note} className="flex items-center gap-1.5">
              <span className="w-9 text-[11px] font-mono font-bold text-slate-400 shrink-0">
                {rowNote.note}
              </span>
              <div className="grid grid-cols-8 gap-1.5 flex-1 min-w-[280px]">
                {Array.from({ length: STEPS }).map((_, cIdx) => {
                  const active = grid[rIdx][cIdx];
                  const isCurrentCol = currentStep === cIdx;
                  return (
                    <button
                      key={cIdx}
                      onClick={() => toggleCell(rIdx, cIdx)}
                      className={`h-8 rounded-lg border transition-all ${
                        active && isCurrentCol
                          ? 'bg-amber-400 border-amber-200 scale-105 shadow-md shadow-amber-400/50'
                          : active
                          ? 'bg-emerald-500 border-emerald-400'
                          : isCurrentCol
                          ? 'bg-slate-800 border-cyan-500/60'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
