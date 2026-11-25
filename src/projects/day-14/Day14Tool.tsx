import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Volume2,
  CheckCircle2,
  Flame,
  Clock,
} from 'lucide-react';

type Mode = 'focus' | 'shortBreak' | 'longBreak';

const MODE_CONFIG: Record<Mode, { label: string; defaultMinutes: number; color: string; ringColor: string }> = {
  focus: {
    label: 'Deep Focus',
    defaultMinutes: 25,
    color: 'text-emerald-400',
    ringColor: '#10b981',
  },
  shortBreak: {
    label: 'Short Break',
    defaultMinutes: 5,
    color: 'text-cyan-400',
    ringColor: '#06b6d4',
  },
  longBreak: {
    label: 'Long Rest',
    defaultMinutes: 15,
    color: 'text-purple-400',
    ringColor: '#a855f7',
  },
};

export const Day14Tool: React.FC = () => {
  const [mode, setMode] = useState<Mode>('focus');
  const [timeLeft, setTimeLeft] = useState<number>(MODE_CONFIG.focus.defaultMinutes * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [completedSessions, setCompletedSessions] = useState<number>(0);
  const [totalFocusMinutes, setTotalFocusMinutes] = useState<number>(0);
  const [currentTask, setCurrentTask] = useState<string>('Refactoring React state and architecture');

  const timerRef = useRef<number | null>(null);

  // Synthesized Web Audio API Chime (Clean harmonic dual-tone bell)
  const playChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const freqs = [523.25, 659.25, 783.99, 1046.5]; // C Major chord

      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);

        gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6 + idx * 0.08);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + 1.8 + idx * 0.08);
      });
    } catch {
      // AudioContext not allowed or unsupported in environment
    }
  };

  const totalDuration = MODE_CONFIG[mode].defaultMinutes * 60;
  const progressPercent = Math.min(100, Math.max(0, ((totalDuration - timeLeft) / totalDuration) * 100));

  // Switch Mode
  const switchMode = (newMode: Mode) => {
    setIsRunning(false);
    setMode(newMode);
    setTimeLeft(MODE_CONFIG[newMode].defaultMinutes * 60);
  };

  // Timer Tick
  useEffect(() => {
    if (isRunning) {
      timerRef.current = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            setIsRunning(false);
            playChime();

            if (mode === 'focus') {
              setCompletedSessions((s) => s + 1);
              setTotalFocusMinutes((m) => m + MODE_CONFIG.focus.defaultMinutes);
              return 0;
            } else {
              return 0;
            }
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, mode]);

  const toggleTimer = () => {
    if (timeLeft === 0) {
      setTimeLeft(totalDuration);
    }
    setIsRunning((prev) => !prev);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setTimeLeft(totalDuration);
  };

  const skipSession = () => {
    setIsRunning(false);
    if (mode === 'focus') {
      switchMode('shortBreak');
    } else {
      switchMode('focus');
    }
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // SVG Ring calculation (Radius: 90, Circumference: 2 * PI * 90 ≈ 565.48)
  const radius = 90;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Mode Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-2.5 rounded-2xl">
        <div className="flex items-center gap-1.5">
          {(['focus', 'shortBreak', 'longBreak'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`text-xs px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                mode === m
                  ? 'bg-slate-800 text-white shadow-md border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {MODE_CONFIG[m].label} ({MODE_CONFIG[m].defaultMinutes}m)
            </button>
          ))}
        </div>

        <button
          onClick={playChime}
          className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-emerald-400 px-2 py-1 transition-colors"
          title="Test synthesized Web Audio chime"
        >
          <Volume2 className="w-3.5 h-3.5" /> Test Sound
        </button>
      </div>

      {/* Main Focus Clock & Radial Progress Ring */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center relative overflow-hidden shadow-2xl">
        {/* Circular SVG Ring */}
        <div className="relative w-64 h-64 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 220 220">
            {/* Background Track */}
            <circle
              cx="110"
              cy="110"
              r={radius}
              className="stroke-slate-800"
              strokeWidth="10"
              fill="transparent"
            />
            {/* Animated Progress Indicator */}
            <circle
              cx="110"
              cy="110"
              r={radius}
              stroke={MODE_CONFIG[mode].ringColor}
              strokeWidth="10"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-1000 ease-linear"
            />
          </svg>

          {/* Center Digital Display */}
          <div className="absolute flex flex-col items-center justify-center text-center">
            <span className={`text-4xl sm:text-5xl font-mono font-extrabold tracking-tight text-white`}>
              {timeFormatted}
            </span>
            <span className={`text-xs font-semibold uppercase tracking-wider mt-1 ${MODE_CONFIG[mode].color}`}>
              {MODE_CONFIG[mode].label}
            </span>
            <span className="text-[10px] text-slate-500 font-mono mt-0.5">
              {Math.round(progressPercent)}% completed
            </span>
          </div>
        </div>

        {/* Current Intention / Task Bar */}
        <div className="w-full max-w-md mt-6">
          <input
            type="text"
            value={currentTask}
            onChange={(e) => setCurrentTask(e.target.value)}
            placeholder="What is your focus priority right now?"
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-center text-slate-200 outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        {/* Primary Controls */}
        <div className="flex items-center gap-3 mt-6">
          <button
            onClick={resetTimer}
            className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all shadow-md"
            title="Reset timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={toggleTimer}
            className={`px-8 py-3.5 rounded-2xl font-extrabold text-sm flex items-center gap-2 transition-all shadow-lg ${
              isRunning
                ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/25 scale-105'
            }`}
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
            {isRunning ? 'Pause' : 'Start Focus'}
          </button>

          <button
            onClick={skipSession}
            className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all shadow-md"
            title="Skip to next session"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Productivity Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-2xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400">Completed Sessions</span>
            <p className="text-base font-mono font-bold text-white">{completedSessions} intervals</p>
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-2xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400">Total Focus Time</span>
            <p className="text-base font-mono font-bold text-white">{totalFocusMinutes} minutes</p>
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 p-3.5 rounded-2xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400">Daily Momentum</span>
            <p className="text-base font-mono font-bold text-amber-400">Flow State Active</p>
          </div>
        </div>
      </div>
    </div>
  );
};
